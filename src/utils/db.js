import initSqlJs from 'sql.js/dist/sql-wasm.js'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'
import { v4 as uuidv4 } from 'uuid'
import { parseRank, rankLabel } from './rank'

let db = null
let fileHandle = null
let photosDirHandle = null
let dbDirectoryHandle = null  // 数据库所在目录的句柄
let dbSource = 'none'         // 'none' | 'local' | 'online'（在线库只读展示）

/* 全量建表 DDL（发布子集导出复用；列顺序即 persons 表 SELECT * 顺序，改动需同步 exportSubsetDb） */
function runCreateTables(target) {
  target.run(`
    CREATE TABLE IF NOT EXISTS persons (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      hui TEXT,
      gender TEXT NOT NULL,
      generation INTEGER DEFAULT 1,
      birth_date TEXT,
      death_date TEXT,
      age_at_death INTEGER,
      burial_place TEXT,
      tomb_address TEXT,
      zibei TEXT,
      zi TEXT,
      hao TEXT,
     排行 TEXT,
      father_id TEXT,
      mother_id TEXT,
      bf_id TEXT,
      jt_id TEXT,
      parent_relationship TEXT,
      family_relationship TEXT,
      occupation TEXT,
      official_title TEXT,
      education TEXT,
      achievements TEXT,
      evaluation TEXT,
      bio TEXT,
      photo_path TEXT,
      shang INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (father_id) REFERENCES persons(id),
      FOREIGN KEY (mother_id) REFERENCES persons(id)
    )
  `)
  target.run(`
    CREATE TABLE IF NOT EXISTS marriages (
      id TEXT PRIMARY KEY,
      husband_id TEXT NOT NULL,
      wife_id TEXT NOT NULL,
      marriage_order INTEGER DEFAULT 1,
      marriage_date TEXT,
      marriage_type TEXT,
      FOREIGN KEY (husband_id) REFERENCES persons(id),
      FOREIGN KEY (wife_id) REFERENCES persons(id)
    )
  `)
  target.run(`
    CREATE TABLE IF NOT EXISTS parent_child (
      id TEXT PRIMARY KEY,
      parent_id TEXT NOT NULL,
      child_id TEXT NOT NULL,
      relation_type TEXT DEFAULT 'father',
      sort_order INTEGER DEFAULT 0,
      FOREIGN KEY (parent_id) REFERENCES persons(id),
      FOREIGN KEY (child_id) REFERENCES persons(id)
    )
  `)
  target.run(`
    CREATE TABLE IF NOT EXISTS family_info (
      id INTEGER PRIMARY KEY,
      family_name TEXT,
      description TEXT,
      created_at TEXT
    )
  `)
  target.run(`
    CREATE TABLE IF NOT EXISTS photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_name TEXT NOT NULL,
      photo_data TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)
  target.run(`
    CREATE TABLE IF NOT EXISTS zibei (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)
}

/* ============ 排行双向同步辅助（模块级，复用 db 连接） ============
 * 口径：男丁在兄弟中论伯仲、女儿单独论长幼（分性别各自编号）。
 * 树可男女混排（sort_order 全局序），但 persons.排行 按性别各算各的。 */

function ensureParentChildSortOrder() {
  try {
    db.run(`ALTER TABLE parent_child ADD COLUMN sort_order INTEGER DEFAULT 0`)
  } catch (e) {
    // 列已存在，忽略
  }
}

/* 取某父全部子女，按 sort_order（混排）返回 [{ child_id, sort_order, gender, 排行 }] */
function fetchChildren(parentId) {
  const stmt = db.prepare(`
    SELECT pc.child_id, pc.sort_order, p.gender, p.排行
    FROM parent_child pc LEFT JOIN persons p ON p.id = pc.child_id
    WHERE pc.parent_id = ?
    ORDER BY pc.sort_order, pc.rowid
  `)
  stmt.bind([parentId])
  const rows = []
  while (stmt.step()) rows.push(stmt.getAsObject())
  stmt.free()
  return rows
}

/* 解析某人主父 id：优先 father_id；否则从 parent_child 取父方（性别 M）；
 * 出继双轨（挂两男性父且有 bf_id）时取非本生父者为嗣父，与 engineAdapter.fuIdOf 同口径。 */
function resolveFatherId(childId) {
  const pStmt = db.prepare('SELECT father_id, bf_id FROM persons WHERE id = ?')
  pStmt.bind([childId])
  let fatherId = null, bioFatherId = null
  if (pStmt.step()) {
    const r = pStmt.getAsObject()
    fatherId = r.father_id || null
    bioFatherId = r.bf_id || null
  }
  pStmt.free()

  const cStmt = db.prepare(`
    SELECT pc.parent_id FROM parent_child pc
    LEFT JOIN persons p ON p.id = pc.parent_id
    WHERE pc.child_id = ? AND p.gender = 'M'
  `)
  cStmt.bind([childId])
  const fathers = []
  while (cStmt.step()) fathers.push(cStmt.getAsObject().parent_id)
  cStmt.free()

  if (fatherId && fathers.includes(fatherId)) return fatherId
  if (fathers.length > 1 && bioFatherId) {
    const adoptive = fathers.find(id => id !== bioFatherId)
    if (adoptive) return adoptive
  }
  return fathers[0] || fatherId || null
}

/* 写 persons.排行（单行，仅改该列与 updated_at） */
function writeRank(personId, rankText) {
  db.run('UPDATE persons SET 排行 = ?, updated_at = ? WHERE id = ?', [
    rankText || null, new Date().toISOString(), personId
  ])
}

export const GenealogyDB = {
  // 初始化数据库引擎
  async init() {
    try {
      const SQL = await initSqlJs({ locateFile: file => wasmUrl })
      db = new SQL.Database()
      this.createTables()
      // 确保新表存在（用于兼容旧数据库文件）
      this.ensureTables()
      // 确保所有必需列存在（兼容旧库）
      this.ensureTableColumns()
      // 新建的空库属于本地库（可编辑）
      dbSource = 'local'
      return db
    } catch (error) {
      console.error('初始化数据库失败:', error)
      throw error
    }
  },

  // 创建表结构
  createTables() {
    runCreateTables(db)
  },

  // 确保所有必要的表都已创建（用于旧数据库迁移）
  ensureTables() {
    try {
      db.run(`
        CREATE TABLE IF NOT EXISTS zibei (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          sort_order INTEGER DEFAULT 0,
          created_at TEXT DEFAULT (datetime('now'))
        )
      `)
    } catch (error) {
      console.error('确保表存在失败:', error)
    }
  },

  /* ============ 发布导出：代数范围完整子集 .db（SYNC 在线库上传用） ============
   * 整库复制后删除范围外数据（schema 完全保真，含补列）：
   * - persons 只保留 [startGen, endGen] 代；parent_child / marriages 删除触及范围外人员的行；
   * - 悬空引用清洗：father_id/mother_id/bf_id/jt_id 指向范围外 → 置 NULL；
   * - 照片内嵌：清空 photos 后把保留人员的照片读出转 base64 写入 photo_data（私版无照片目录也能显示）。
   * readPhoto 可注入（测试用），默认走 getPhoto（文件系统优先，回退读库）。 */
  async exportSubsetDb({ startGen = 1, endGen = Infinity, readPhoto } = {}) {
    if (!db) throw new Error('数据库未加载')
    const SQL = await initSqlJs({ locateFile: file => wasmUrl })
    const out = new SQL.Database(db.export())

    const lo = Math.max(1, Math.floor(+startGen || 1))
    const hi = Number.isFinite(+endGen) ? Math.floor(+endGen) : Number.MAX_SAFE_INTEGER

    out.run('DELETE FROM persons WHERE generation < ? OR generation > ?', [lo, hi])
    out.run('DELETE FROM parent_child WHERE parent_id NOT IN (SELECT id FROM persons) OR child_id NOT IN (SELECT id FROM persons)')
    out.run('DELETE FROM marriages WHERE husband_id NOT IN (SELECT id FROM persons) OR wife_id NOT IN (SELECT id FROM persons)')
    ;['father_id', 'mother_id', 'bf_id', 'jt_id'].forEach(col => {
      out.run(`UPDATE persons SET ${col}=NULL WHERE ${col} IS NOT NULL AND ${col} NOT IN (SELECT id FROM persons)`)
    })

    /* 照片内嵌：逐个读取保留人员的照片，base64 写入 photos 表 */
    out.run('DELETE FROM photos')
    const reader = readPhoto || ((p) => GenealogyDB.getPhoto(p))
    const kept = out.exec('SELECT id, photo_path FROM persons WHERE photo_path IS NOT NULL')
    if (kept.length) {
      const ins = out.prepare('INSERT INTO photos (file_name, photo_data) VALUES (?,?)')
      for (const r of kept[0].values) {
        const path = String(r[1])
        try {
          const dataUrl = await reader(path)
          if (dataUrl) ins.run([path, String(dataUrl)])
        } catch (e) { /* 读不到的照片跳过 */ }
      }
      ins.free()
    }

    const cnt = out.exec('SELECT COUNT(*) FROM persons')
    const maxGen = out.exec('SELECT MAX(generation) FROM persons')
    const personCount = cnt.length ? +cnt[0].values[0][0] : 0
    const realEnd = maxGen.length && maxGen[0].values[0][0] != null ? +maxGen[0].values[0][0] : lo
    const data = out.export()
    out.close()
    return { data, personCount, genStart: lo, genEnd: realEnd }
  },

  // 打开本地文件
  async openFile() {    if (!window.showOpenFilePicker) {
      alert('您的浏览器不支持直接打开本地文件，请使用 Chrome 或 Edge 浏览器（版本 86+）')
      return false
    }

    try {
      ;[fileHandle] = await window.showOpenFilePicker({
        types: [
          {
            description: 'SQLite Database',
            accept: {
              'application/x-sqlite3': ['.db', '.sqlite']
            }
          }
        ],
        multiple: false
      })

      const file = await fileHandle.getFile()
      const buffer = await file.arrayBuffer()

      const SQL = await initSqlJs({ locateFile: file => wasmUrl })
      db = new SQL.Database(new Uint8Array(buffer))

      // 确保新表存在（旧数据库迁移）
      this.ensureTables()
      // 确保所有必需列存在（旧库自动补列，含 bf_id/jt_id）
      this.ensureTableColumns()
      // 唯一父/母清洗（修复历史双挂：同一人多条母亲/父亲关系只保留一条）
      this.normalizeUniqueParents()

      // 本地库来源标记（照片目录句柄重置）
      dbSource = 'local'
      photosDirHandle = null
      dbDirectoryHandle = null

      console.log('成功加载本地数据库')
      return true
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('打开文件失败:', err)
        alert('打开文件失败: ' + err.message)
      }
      return false
    }
  },

  // 设置数据库所在目录（用于照片存储）- 在打开数据库后调用
  // 用户选择目录后，自动检测/创建 photos 子文件夹
  async setPhotosDirectory() {
    if (!window.showDirectoryPicker) {
      alert('您的浏览器不支持目录选择功能，照片功能将不可用')
      return { success: false, photosExists: false }
    }

    try {
      dbDirectoryHandle = await window.showDirectoryPicker()
      
      // 检测是否已存在 photos 文件夹
      let photosExists = false
      try {
        photosDirHandle = await dbDirectoryHandle.getDirectoryHandle('photos', { create: false })
        photosExists = true
        console.log('已找到现有的照片存储目录:', 'photos')
      } catch (e) {
        // photos 文件夹不存在，需要创建
        photosExists = false
        photosDirHandle = null
      }
      
      return { success: true, photosExists }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('设置目录失败:', err)
        alert('设置目录失败: ' + err.message)
      }
      return { success: false, photosExists: false }
    }
  },

  // 创建 photos 文件夹
  async createPhotosDirectory() {
    if (!dbDirectoryHandle) {
      return false
    }

    try {
      photosDirHandle = await dbDirectoryHandle.getDirectoryHandle('photos', { create: true })
      console.log('已创建照片存储目录:', 'photos')
      return true
    } catch (err) {
      console.error('创建 photos 文件夹失败:', err)
      return false
    }
  },

  // 检查是否已设置照片目录
  hasPhotosDirectory() {
    return photosDirHandle !== null
  },

  // 检查数据库是否已加载
  isLoaded() {
    return db !== null
  },

  // 当前数据来源：'none' | 'local' | 'online'
  getDbSource() {
    return dbSource
  },

  // 在线库只读模式（私版）
  isReadOnly() {
    return dbSource === 'online'
  },

  // 拉取在线库 .db 并加载（私版只读展示；不设文件句柄，不阻塞本地功能）
  async loadOnlineDb(url) {
    const res = await fetch(url, { cache: 'no-cache' })
    if (!res.ok) throw new Error('在线库返回 HTTP ' + res.status)
    const buffer = await res.arrayBuffer()
    const SQL = await initSqlJs({ locateFile: file => wasmUrl })
    db = new SQL.Database(new Uint8Array(buffer))
    this.ensureTables()
    this.ensureTableColumns()
    dbSource = 'online'
    fileHandle = null
    photosDirHandle = null
    dbDirectoryHandle = null
    return true
  },

  // 设置目录句柄（由 App.vue 调用）
  async setDirectoryHandle(dirHandle) {
    dbDirectoryHandle = dirHandle
    
    // 同时设置 photosDirHandle
    try {
      photosDirHandle = await dirHandle.getDirectoryHandle('photos', { create: true })
    } catch (e) {
      console.error('获取 photos 目录失败:', e)
      photosDirHandle = null
    }
  },

  // 保存到本地文件
  async saveFile() {
    if (!db) {
      alert('没有可保存的数据')
      return false
    }

    if (dbSource === 'online') {
      alert('当前展示的是在线库（只读）。请新建本地族谱或打开本地 .db 文件后再保存。')
      return false
    }

    if (!fileHandle) {
      return this.saveAsFile()
    }

    try {
      const writable = await fileHandle.createWritable()
      const data = db.export()
      await writable.write(data)
      await writable.close()
      
      return true
    } catch (err) {
      console.error('保存失败:', err)
      alert('保存失败，请确保您有该文件的写入权限')
      return false
    }
  },

  // 另存为
  async saveAsFile() {
    if (!window.showSaveFilePicker) {
      alert('您的浏览器不支持此功能')
      return false
    }

    try {
      fileHandle = await window.showSaveFilePicker({
        types: [
          {
            description: 'SQLite Database',
            accept: {
              'application/x-sqlite3': ['.db']
            }
          }
        ],
        suggestedName: 'genealogy.db'
      })
      
      return this.saveFile()
    } catch (e) {
      return false
    }
  },

  // 获取数据库实例
  getDb() {
    return db
  },

  // 清空数据库
  clearDb() {
    if (db) {
      db.close()
      db = null
      fileHandle = null
    }
  },

  // ========== 人员操作 ==========

  // 确保表有所有必需的列
  ensureTableColumns() {
    try {
      // 获取现有的列
      const result = db.exec("PRAGMA table_info(persons)")
      const existingColumns = new Set()

      if (result.length > 0 && result[0].values) {
        result[0].values.forEach(row => {
          existingColumns.add(row[1]) // 列名在第二位
        })
      }

      // 检查并添加缺失的列
      const requiredColumns = [
        { name: 'zibei', sql: 'ALTER TABLE persons ADD COLUMN zibei TEXT' },
        { name: 'hui', sql: 'ALTER TABLE persons ADD COLUMN hui TEXT' },
        { name: 'age_at_death', sql: 'ALTER TABLE persons ADD COLUMN age_at_death INTEGER' },
        { name: 'burial_place', sql: 'ALTER TABLE persons ADD COLUMN burial_place TEXT' },
        { name: 'tomb_address', sql: 'ALTER TABLE persons ADD COLUMN tomb_address TEXT' },
        { name: 'tomb_lng', sql: 'ALTER TABLE persons ADD COLUMN tomb_lng REAL' },
        { name: 'tomb_lat', sql: 'ALTER TABLE persons ADD COLUMN tomb_lat REAL' },
        { name: 'zi', sql: 'ALTER TABLE persons ADD COLUMN zi TEXT' },
        { name: 'hao', sql: 'ALTER TABLE persons ADD COLUMN hao TEXT' },
        { name: '排行', sql: 'ALTER TABLE persons ADD COLUMN 排行 TEXT' },
        { name: 'father_id', sql: 'ALTER TABLE persons ADD COLUMN father_id TEXT' },
        { name: 'mother_id', sql: 'ALTER TABLE persons ADD COLUMN mother_id TEXT' },
        { name: 'parent_relationship', sql: 'ALTER TABLE persons ADD COLUMN parent_relationship TEXT' },
        { name: 'family_relationship', sql: 'ALTER TABLE persons ADD COLUMN family_relationship TEXT' },
        { name: 'occupation', sql: 'ALTER TABLE persons ADD COLUMN occupation TEXT' },
        { name: 'official_title', sql: 'ALTER TABLE persons ADD COLUMN official_title TEXT' },
        { name: 'education', sql: 'ALTER TABLE persons ADD COLUMN education TEXT' },
        { name: 'achievements', sql: 'ALTER TABLE persons ADD COLUMN achievements TEXT' },
        { name: 'evaluation', sql: 'ALTER TABLE persons ADD COLUMN evaluation TEXT' },
        { name: 'bio', sql: 'ALTER TABLE persons ADD COLUMN bio TEXT' },
        { name: 'photo_path', sql: 'ALTER TABLE persons ADD COLUMN photo_path TEXT' },
        { name: 'shang', sql: 'ALTER TABLE persons ADD COLUMN shang INTEGER DEFAULT 0' },
        { name: 'bf_id', sql: 'ALTER TABLE persons ADD COLUMN bf_id TEXT' },
        { name: 'jt_id', sql: 'ALTER TABLE persons ADD COLUMN jt_id TEXT' }
      ]

      requiredColumns.forEach(col => {
        if (!existingColumns.has(col.name)) {
          try {
            db.run(col.sql)
            console.log(`已添加列: ${col.name}`)
          } catch (e) {
            // 列可能已存在，忽略错误
          }
        }
      })

      // marriages 表补列（存量库 ALTER 补 marriage_type）
      const mResult = db.exec("PRAGMA table_info(marriages)")
      const mExisting = new Set()
      if (mResult.length > 0 && mResult[0].values) {
        mResult[0].values.forEach(row => mExisting.add(row[1]))
      }
      const marriageColumns = [
        { name: 'marriage_type', sql: 'ALTER TABLE marriages ADD COLUMN marriage_type TEXT' }
      ]
      marriageColumns.forEach(col => {
        if (!mExisting.has(col.name)) {
          try {
            db.run(col.sql)
            console.log(`已添加列: marriages.${col.name}`)
          } catch (e) {
            // 列可能已存在，忽略错误
          }
        }
      })
    } catch (error) {
      console.error('检查表列失败:', error)
    }
  },

  // 添加人员
  addPerson(person) {
    // 确保表有所有必需的列
    this.ensureTableColumns()

    const id = person.id || uuidv4()
    const now = new Date().toISOString()

    db.run(`
      INSERT INTO persons (id, name, hui, gender, generation, birth_date, death_date, age_at_death, burial_place, tomb_address, tomb_lng, tomb_lat, zibei, zi, hao, 排行, father_id, mother_id, bf_id, jt_id, parent_relationship, family_relationship, occupation, official_title, education, achievements, evaluation, bio, photo_path, shang, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      id,
      person.name || null,
      person.hui || null,
      person.gender || null,
      person.generation || 1,
      person.birth_date || null,
      person.death_date || null,
      person.age_at_death || null,
      person.burial_place || null,
      person.tomb_address || null,
      person.tomb_lng || null,
      person.tomb_lat || null,
      person.zibei || null,
      person.zi || null,
      person.hao || null,
      person.排行 || null,
      person.father_id || null,
      person.mother_id || null,
      person.bf_id || null,
      person.jt_id || null,
      person.parent_relationship || null,
      person.family_relationship || null,
      person.occupation || null,
      person.official_title || null,
      person.education || null,
      person.achievements || null,
      person.evaluation || null,
      person.bio || null,
      person.photo_path || null,
      person.shang ? 1 : 0,
      now,
      now
    ])

    return id
  },

  // 更新人员
  updatePerson(id, person) {
    // 确保表有所有必需的列
    this.ensureTableColumns()

    const now = new Date().toISOString()

    db.run(`
      UPDATE persons
      SET name = ?, hui = ?, gender = ?, generation = ?, birth_date = ?, death_date = ?, age_at_death = ?, burial_place = ?, tomb_address = ?, tomb_lng = ?, tomb_lat = ?, zibei = ?, zi = ?, hao = ?, 排行 = ?, father_id = ?, mother_id = ?, bf_id = ?, jt_id = ?, parent_relationship = ?, family_relationship = ?, occupation = ?, official_title = ?, education = ?, achievements = ?, evaluation = ?, bio = ?, photo_path = ?, shang = ?, updated_at = ?
      WHERE id = ?
    `, [
      person.name || null,
      person.hui || null,
      person.gender || null,
      person.generation,
      person.birth_date || null,
      person.death_date || null,
      person.age_at_death || null,
      person.burial_place || null,
      person.tomb_address || null,
      person.tomb_lng || null,
      person.tomb_lat || null,
      person.zibei || null,
      person.zi || null,
      person.hao || null,
      person.排行 || null,
      person.father_id || null,
      person.mother_id || null,
      person.bf_id || null,
      person.jt_id || null,
      person.parent_relationship || null,
      person.family_relationship || null,
      person.occupation || null,
      person.official_title || null,
      person.education || null,
      person.achievements || null,
      person.evaluation || null,
      person.bio || null,
      person.photo_path || null,
      person.shang ? 1 : 0,
      now,
      id
    ])
  },

  // 删除人员
  deletePerson(id) {
    db.run('DELETE FROM parent_child WHERE child_id = ?', [id])
    db.run('DELETE FROM parent_child WHERE parent_id = ?', [id])
    db.run('DELETE FROM marriages WHERE husband_id = ? OR wife_id = ?', [id, id])
    // 清理其他人员指向被删者的引用，避免悬空
    db.run('UPDATE persons SET father_id = NULL WHERE father_id = ?', [id])
    db.run('UPDATE persons SET mother_id = NULL WHERE mother_id = ?', [id])
    db.run('UPDATE persons SET bf_id = NULL WHERE bf_id = ?', [id])
    db.run('UPDATE persons SET jt_id = NULL WHERE jt_id = ?', [id])
    db.run('DELETE FROM persons WHERE id = ?', [id])
  },

  // 查询人员
  getPerson(id) {
    const stmt = db.prepare('SELECT * FROM persons WHERE id = ?')
    stmt.bind([id])
    let person = null
    if (stmt.step()) {
      person = stmt.getAsObject()
    }
    stmt.free()
    return person
  },

  // 查询所有人员
  getAllPersons() {
    const stmt = db.prepare('SELECT * FROM persons ORDER BY generation, name')
    const persons = []
    while (stmt.step()) {
      persons.push(stmt.getAsObject())
    }
    stmt.free()
    return persons
  },

  // 查询全部亲子关系（吊线图等全量视图一次取数用）
  getAllParentChild() {
    const stmt = db.prepare('SELECT parent_id, child_id, sort_order, relation_type FROM parent_child ORDER BY parent_id, sort_order, rowid')
    const rows = []
    while (stmt.step()) {
      rows.push(stmt.getAsObject())
    }
    stmt.free()
    return rows
  },

  // ========== 婚姻关系操作 ==========
  
  // 添加婚姻
  addMarriage(husbandId, wifeId, marriageOrder = 1, marriageType = null) {
    const id = uuidv4()
    db.run(`
      INSERT INTO marriages (id, husband_id, wife_id, marriage_order, marriage_type)
      VALUES (?, ?, ?, ?, ?)
    `, [id, husbandId, wifeId, marriageOrder, marriageType || null])
    return id
  },

  // 更新婚配类型（元配/继配/招赘/入赘）
  updateMarriageType(marriageId, marriageType) {
    db.run('UPDATE marriages SET marriage_type = ? WHERE id = ?', [marriageType || null, marriageId])
  },

  // 获取人员的配偶
  getSpouses(personId) {
    const stmt = db.prepare(`
      SELECT p.*, m.id as marriage_id, m.marriage_order, m.marriage_type, 'husband' as relation
      FROM persons p
      JOIN marriages m ON p.id = m.husband_id
      WHERE m.wife_id = ?
      UNION
      SELECT p.*, m.id as marriage_id, m.marriage_order, m.marriage_type, 'wife' as relation
      FROM persons p
      JOIN marriages m ON p.id = m.wife_id
      WHERE m.husband_id = ?
      ORDER BY marriage_order
    `)
    stmt.bind([personId, personId])
    
    const spouses = []
    while (stmt.step()) {
      spouses.push(stmt.getAsObject())
    }
    stmt.free()
    return spouses
  },

  // ========== 亲子关系操作 ==========
  
  // 添加亲子关系
  // 规则：一人只能有一个父亲/一个母亲（生父生母唯一；出继/兼祧等用 bf_id/jt_id/称谓表达，
  // 不占 father/mother 位）。重复添加同一关系幂等跳过；已有其他母亲/父亲时抛
  // code='DUP_PARENT' 错误（调用方可据此弹「改挂」确认）。
  addParentChild(parentId, childId, relationType = 'father') {
    // 幂等：同一对亲子关系已存在则不再插入
    const dupStmt = db.prepare('SELECT id FROM parent_child WHERE parent_id = ? AND child_id = ?')
    dupStmt.bind([parentId, childId])
    const dupExists = dupStmt.step()
    dupStmt.free()
    if (dupExists) return { ok: false, reason: 'exists' }

    // 唯一父/母约束
    if (relationType === 'mother' || relationType === 'father') {
      const col = relationType === 'mother' ? 'mother_id' : 'father_id'
      const label = relationType === 'mother' ? '母亲' : '父亲'
      const conflictStmt = db.prepare(`
        SELECT pc.parent_id, p.name
        FROM parent_child pc
        JOIN persons p ON p.id = pc.parent_id
        WHERE pc.child_id = ? AND pc.relation_type = ? AND pc.parent_id <> ?
        LIMIT 1
      `)
      conflictStmt.bind([childId, relationType, parentId])
      let conflict = null
      if (conflictStmt.step()) {
        const row = conflictStmt.get()
        conflict = { parentId: row[0], name: row[1] }
      }
      conflictStmt.free()
      if (conflict) {
        const err = new Error(`「${conflict.name}」已是该人员的${label}`)
        err.code = 'DUP_PARENT'
        err.relationType = relationType
        err.conflictParentId = conflict.parentId
        err.conflictName = conflict.name
        throw err
      }
      // 注：不做 persons.mother_id/father_id 字段兜底检查——改挂流程中本方法
      // 先于字段更新执行（先删旧关系再写新关系），字段此时仍指旧方属正常状态；
      // 双轨同步由调用方（addChildToMother）完成，历史脱节由 normalizeUniqueParents 清洗。
    }

    // 获取当前最大的排序值
    const stmt = db.prepare('SELECT MAX(sort_order) as max_order FROM parent_child WHERE parent_id = ?')
    stmt.bind([parentId])
    let maxOrder = 0
    if (stmt.step()) {
      maxOrder = stmt.get()[0] || 0
    }
    stmt.free()

    const id = uuidv4()
    db.run(`
      INSERT INTO parent_child (id, parent_id, child_id, relation_type, sort_order)
      VALUES (?, ?, ?, ?, ?)
    `, [id, parentId, childId, relationType, maxOrder + 1])
    return { ok: true }
  },

  // 移除亲子关系（改挂父亲/母亲时先解除旧关系用）
  removeParentChild(parentId, childId) {
    db.run('DELETE FROM parent_child WHERE parent_id = ? AND child_id = ?', [parentId, childId])
  },

  // 存量数据清洗：同一人员多条父亲/母亲亲子关系 → 各保留一条并同步 persons 字段。
  // 打开本地库时自动执行，修复历史双挂数据（保留 persons 指向者，否则保留最早一条）。
  normalizeUniqueParents() {
    try {
      for (const rel of ['mother', 'father']) {
        const col = rel === 'mother' ? 'mother_id' : 'father_id'
        const dupStmt = db.prepare(`
          SELECT child_id FROM parent_child WHERE relation_type = ?
          GROUP BY child_id HAVING COUNT(*) > 1
        `)
        dupStmt.bind([rel])
        const dupChildren = []
        while (dupStmt.step()) dupChildren.push(dupStmt.get()[0])
        dupStmt.free()

        for (const childId of dupChildren) {
          const keepStmt = db.prepare(`
            SELECT pc.id, pc.parent_id
            FROM parent_child pc
            WHERE pc.child_id = ? AND pc.relation_type = ?
            ORDER BY (pc.parent_id = (SELECT ${col} FROM persons WHERE id = ?)) DESC, pc.sort_order ASC, pc.rowid ASC
            LIMIT 1
          `)
          keepStmt.bind([childId, rel, childId])
          let keep = null
          if (keepStmt.step()) keep = { id: keepStmt.get()[0], parentId: keepStmt.get()[1] }
          keepStmt.free()
          if (!keep) continue

          db.run('DELETE FROM parent_child WHERE child_id = ? AND relation_type = ? AND id <> ?', [childId, rel, keep.id])

          // 同步 persons 字段与保留的关系一致
          const syncStmt = db.prepare(`SELECT name FROM persons WHERE id = ? AND (${col} IS NULL OR ${col} <> ?)`)
          syncStmt.bind([childId, keep.parentId])
          const needSync = syncStmt.step()
          syncStmt.free()
          if (needSync) {
            db.run(`UPDATE persons SET ${col} = ?, updated_at = datetime('now') WHERE id = ?`, [keep.parentId, childId])
          }
        }
      }
    } catch (e) {
      console.warn('唯一父母关系清洗失败（不影响打开）:', e)
    }
  },

  // 获取人员的父母
  getParents(personId) {
    const stmt = db.prepare(`
      SELECT p.*, pc.relation_type
      FROM persons p
      JOIN parent_child pc ON p.id = pc.parent_id
      WHERE pc.child_id = ?
    `)
    stmt.bind([personId])
    
    const parents = []
    while (stmt.step()) {
      parents.push(stmt.getAsObject())
    }
    stmt.free()
    return parents
  },

  // 获取人员的子女
  getChildren(personId) {
    try {
      // 尝试使用 sort_order 字段
      const stmt = db.prepare(`
        SELECT p.*, pc.sort_order
        FROM persons p
        JOIN parent_child pc ON p.id = pc.child_id
        WHERE pc.parent_id = ?
        ORDER BY pc.sort_order, p.birth_date
      `)
      stmt.bind([personId])
      
      const children = []
      while (stmt.step()) {
        const child = stmt.getAsObject()
        children.push(child)
      }
      stmt.free()
      return children
    } catch (error) {
      // 如果 sort_order 字段不存在，使用备用查询
      const stmt = db.prepare(`
        SELECT p.*
        FROM persons p
        JOIN parent_child pc ON p.id = pc.child_id
        WHERE pc.parent_id = ?
        ORDER BY p.birth_date
      `)
      stmt.bind([personId])
      
      const children = []
      while (stmt.step()) {
        children.push(stmt.getAsObject())
      }
      stmt.free()
      return children
    }
  },

  // 获取某人在其父节点中的排行（分性别：男丁只在儿子中论、女儿单独论）
  getChildRankInParent(childId) {
    try {
      const parentId = resolveFatherId(childId)
      if (!parentId) return null
      const children = fetchChildren(parentId)
      const person = this.getPerson(childId)
      if (!person) return null
      const gender = person.gender
      let rank = 0
      for (const c of children) {
        if (c.gender !== gender) continue
        rank++
        if (c.child_id === childId) return rank
      }
      return null
    } catch (error) {
      console.error('获取排行失败:', error)
      return null
    }
  },

  // 重新排序子节点（同父调序）：改 sort_order 后自动按性别重算并写回 persons.排行
  reorderChildren(parentId, fromIndex, toIndex) {
    try {
      ensureParentChildSortOrder()
      const children = fetchChildren(parentId)

      if (fromIndex < 0 || fromIndex >= children.length || toIndex < 0 || toIndex >= children.length) {
        return
      }
      const [movedChild] = children.splice(fromIndex, 1)
      children.splice(toIndex, 0, movedChild)

      children.forEach((child, index) => {
        const updateStmt = db.prepare(`
          UPDATE parent_child SET sort_order = ? WHERE parent_id = ? AND child_id = ?
        `)
        updateStmt.bind([index + 1, parentId, child.child_id])
        updateStmt.step()
        updateStmt.free()
      })
      this.recalcRanksByParent(parentId)
    } catch (error) {
      console.error('排序失败:', error)
      throw error
    }
  },

  /* 按当前混排树顺序，分性别重算同父全部子女排行，写回 persons.排行。
   * 男丁在儿子中 1..N → 长子/次子/三子…；女儿在女儿中 1..N → 长女/次女/三女…
   * 出继者按当前父节点口径计算（persons.排行 单字段的固有局限）。 */
  recalcRanksByParent(parentId) {
    if (!parentId) return
    try {
      const children = fetchChildren(parentId)
      let maleRank = 0, femaleRank = 0
      children.forEach(c => {
        if (c.gender === 'F') {
          femaleRank++
          writeRank(c.child_id, rankLabel(femaleRank, 'F'))
        } else {
          maleRank++
          writeRank(c.child_id, rankLabel(maleRank, 'M'))
        }
      })
    } catch (error) {
      console.error('重算排行失败:', error)
      throw error
    }
  },

  /* 手写排行文本 → 反写树顺序（同性别组内换位，跨性别交错位置不动）。
   * 返回 { ok, reason, appliedRank }：
   *   - 解析失败 → { ok:false, reason:'invalid' }，不改树、不改排行字段
   *   - 越界钳位 → { ok:true, appliedRank }，排序到该性别末位
   * 前置：调用方已用 updatePerson 写入用户填的排行；本方法解析该值并调序，
   *       随后 recalc 会把 persons.排行 覆盖为钳位后的实际值。 */
  reorderByRank(personId, rankText, parentIdHint = null) {
    const target = parseRank(rankText)
    if (target == null) return { ok: false, reason: 'invalid' }

    const person = this.getPerson(personId)
    if (!person) return { ok: false, reason: 'no-person' }
    const parentId = parentIdHint || resolveFatherId(personId)
    if (!parentId) return { ok: false, reason: 'no-parent' }

    ensureParentChildSortOrder()
    const children = fetchChildren(parentId)
    const gender = person.gender
    const sameSexIdx = []
    children.forEach((c, i) => { if (c.gender === gender) sameSexIdx.push(i) })
    if (!sameSexIdx.length) return { ok: false, reason: 'no-siblings' }

    const curPos = sameSexIdx.findIndex(i => children[i].child_id === personId)
    if (curPos < 0) return { ok: false, reason: 'not-in-parent' }

    // 目标序号（1 基）钳位到该性别实际人数
    const newPos = Math.max(0, Math.min(target - 1, sameSexIdx.length - 1))
    if (newPos !== curPos) {
      // 同性别槽位上重排：取出同性别 child_id 序列，移动目标，再写回这些槽位
      const idsInSlots = sameSexIdx.map(i => children[i].child_id)
      const [moved] = idsInSlots.splice(curPos, 1)
      idsInSlots.splice(newPos, 0, moved)
      sameSexIdx.forEach((slot, k) => {
        const updateStmt = db.prepare(`
          UPDATE parent_child SET sort_order = ? WHERE parent_id = ? AND child_id = ?
        `)
        updateStmt.bind([slot + 1, parentId, idsInSlots[k]])
        updateStmt.step()
        updateStmt.free()
      })
    }

    this.recalcRanksByParent(parentId)
    const appliedRank = Math.min(target, sameSexIdx.length)
    return { ok: true, appliedRank: rankLabel(appliedRank, gender) }
  },

  // ========== 统计信息 ==========
  
  getStats() {
    const totalPersons = db.exec('SELECT COUNT(*) as count FROM persons')[0]?.values[0][0] || 0
    const maleCount = db.exec("SELECT COUNT(*) as count FROM persons WHERE gender = 'M'")[0]?.values[0][0] || 0
    const femaleCount = db.exec("SELECT COUNT(*) as count FROM persons WHERE gender = 'F'")[0]?.values[0][0] || 0
    const maxGeneration = db.exec('SELECT MAX(generation) as max_gen FROM persons')[0]?.values[0][0] || 0
    const marriageCount = db.exec('SELECT COUNT(*) as count FROM marriages')[0]?.values[0][0] || 0
    const livingCount = db.exec("SELECT COUNT(*) as count FROM persons WHERE death_date IS NULL OR death_date = ''")[0]?.values[0][0] || 0
    const livingMaleCount = db.exec("SELECT COUNT(*) as count FROM persons WHERE gender = 'M' AND (death_date IS NULL OR death_date = '')")[0]?.values[0][0] || 0
    const livingFemaleCount = db.exec("SELECT COUNT(*) as count FROM persons WHERE gender = 'F' AND (death_date IS NULL OR death_date = '')")[0]?.values[0][0] || 0
    
    return {
      totalPersons,
      maleCount,
      femaleCount,
      maxGeneration,
      marriageCount,
      livingCount,
      livingMaleCount,
      livingFemaleCount
    }
  },

  getRecentGenerations(limit = 10) {
    const result = db.exec(`
      SELECT generation, COUNT(*) as count 
      FROM persons 
      WHERE generation IS NOT NULL
      GROUP BY generation 
      ORDER BY generation DESC
      LIMIT ${parseInt(limit)}
    `)
    
    const data = []
    if (result.length > 0) {
      result[0].values.forEach(row => {
        data.push({ generation: row[0], count: row[1] })
      })
    }
    // 按 generation 升序返回，方便图表从左到右展示
    return data.reverse()
  },

  // ========== 树形数据获取 ==========
  
  // 获取根节点（第一代或没有父母的人）
  getRootPersons() {
    // 获取所有第1代人员
    const stmt = db.prepare(`
      SELECT p.* FROM persons p
      WHERE p.generation = 1
      ORDER BY p.name
    `)
    
    const allRoots = []
    while (stmt.step()) {
      allRoots.push(stmt.getAsObject())
    }
    stmt.free()
    
    // 过滤掉那些是配偶的第1代人员
    const roots = allRoots.filter(person => {
      // 检查这个人是否是其他人的配偶
      const stmt = db.prepare(`
        SELECT COUNT(*) as count FROM marriages
        WHERE husband_id = ? OR wife_id = ?
      `)
      stmt.bind([person.id, person.id])
      let isSpouse = false
      if (stmt.step()) {
        const count = stmt.get()[0]
        isSpouse = count > 0
      }
      stmt.free()
      return !isSpouse
    })
    
    // 如果过滤后没有根节点，返回第一个第1代人员
    if (roots.length === 0 && allRoots.length > 0) {
      return [allRoots[0]]
    }
    
    return roots
  },

  // 递归获取完整的树形数据
  getTreeData() {
    const roots = this.getRootPersons()
    return roots.map(root => this.buildTreeNode(root))
  },

  // 构建树节点
  buildTreeNode(person, parent = null) {
    const node = {
      id: person.id,
      name: person.name,
      hui: person.hui,
      gender: person.gender,
      generation: person.generation,
      birth_date: person.birth_date,
      death_date: person.death_date,
      age_at_death: person.age_at_death,
      burial_place: person.burial_place,
      tomb_address: person.tomb_address,
      tomb_lng: person.tomb_lng,
      tomb_lat: person.tomb_lat,
      zibei: person.zibei,
      zi: person.zi,
      hao: person.hao,
      排行: person.排行,
      father_id: person.father_id,
      mother_id: person.mother_id,
      bf_id: person.bf_id,
      jt_id: person.jt_id,
      parent_relationship: person.parent_relationship,
      family_relationship: person.family_relationship,
      occupation: person.occupation,
      official_title: person.official_title,
      education: person.education,
      achievements: person.achievements,
      evaluation: person.evaluation,
      bio: person.bio,
      photo_path: person.photo_path,
      parent: parent,
      children: []
    }

    // 获取配偶
    const spouses = this.getSpouses(person.id)
    node.spouses = spouses

    // 获取子女（只包括以当前人员为直接父节点的子女）
    const children = this.getChildren(person.id)
    node.children = children.map(child => this.buildTreeNode(child, node))

    return node
  },

  // 保存照片到文件系统
  async savePhoto(fileName, dataUrl, personName) {
    if (!photosDirHandle) {
      throw new Error('照片目录未初始化，请先打开数据库文件')
    }

    try {
      // 创建以姓名命名的子文件夹
      const safeName = personName.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_')
      const personDirHandle = await photosDirHandle.getDirectoryHandle(safeName, { create: true })

      // 将 base64 数据转换为 Blob
      const base64Data = dataUrl.split(',')[1]
      const binaryString = atob(base64Data)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }

      // 保存文件
      const fileHandle = await personDirHandle.getFileHandle(fileName, { create: true })
      const writable = await fileHandle.createWritable()
      await writable.write(bytes)
      await writable.close()

      // 返回相对路径
      return `photos/${safeName}/${fileName}`
    } catch (error) {
      console.error('保存照片到文件系统失败:', error)
      throw error
    }
  },

  // 获取照片：优先文件系统（本地库 + 照片目录），无目录时回退读库内嵌照片（在线库发布后私版可见）
  async getPhoto(photoPath) {
    if (photosDirHandle) {
      try {
        const parts = photoPath.replace('photos/', '').split('/')
        if (parts.length >= 2) {
          const [safeName, ...fileNameParts] = parts
          const fileName = fileNameParts.join('/')

          const personDirHandle = await photosDirHandle.getDirectoryHandle(safeName)
          const fileHandle = await personDirHandle.getFileHandle(fileName)
          const file = await fileHandle.getFile()
          const buffer = await file.arrayBuffer()
          const bytes = new Uint8Array(buffer)

          // 使用更安全的方式转换 base64，避免大文件超出参数限制
          let binary = ''
          const len = bytes.byteLength
          for (let i = 0; i < len; i++) {
            binary += String.fromCharCode(bytes[i])
          }
          const base64 = btoa(binary)
          return `data:image/jpeg;base64,${base64}`
        }
      } catch (error) {
        // 文件不存在时回退读库
      }
    }

    if (db) {
      try {
        const stmt = db.prepare('SELECT photo_data FROM photos WHERE file_name = ?')
        stmt.bind([photoPath])
        let dataUrl = null
        if (stmt.step()) dataUrl = stmt.getAsObject().photo_data || null
        stmt.free()
        if (!dataUrl) return null
        dataUrl = String(dataUrl)
        return dataUrl.startsWith('data:') ? dataUrl : `data:image/jpeg;base64,${dataUrl}`
      } catch (error) {
        return null
      }
    }
    return null
  },

  // 删除照片
  async deletePhoto(photoPath) {
    if (!photosDirHandle) {
      return
    }

    try {
      const parts = photoPath.replace('photos/', '').split('/')
      if (parts.length >= 2) {
        const [safeName, ...fileNameParts] = parts
        const fileName = fileNameParts.join('/')

        const personDirHandle = await photosDirHandle.getDirectoryHandle(safeName)
        const fileHandle = await personDirHandle.getFileHandle(fileName)
        await fileHandle.remove()
      }
    } catch (error) {
      console.error('删除照片失败:', error)
    }
  },

  // ========== 字辈管理 ==========

  // 获取所有字辈
  getZibeiList() {
    const stmt = db.prepare('SELECT * FROM zibei ORDER BY sort_order, id')
    const list = []
    while (stmt.step()) {
      list.push(stmt.getAsObject())
    }
    stmt.free()
    return list
  },

  // 添加字辈
  addZibei(name) {
    const stmt = db.prepare('SELECT MAX(sort_order) as max_order FROM zibei')
    let maxOrder = 0
    if (stmt.step()) {
      maxOrder = stmt.get()[0] || 0
    }
    stmt.free()

    db.run(`
      INSERT INTO zibei (name, sort_order)
      VALUES (?, ?)
    `, [name, maxOrder + 1])

    const result = db.exec('SELECT last_insert_rowid() as id')
    return result[0]?.values[0][0]
  },

  // 更新字辈
  updateZibei(id, name) {
    db.run('UPDATE zibei SET name = ? WHERE id = ?', [name, id])
  },

  // 删除字辈
  deleteZibei(id) {
    db.run('DELETE FROM zibei WHERE id = ?', [id])
  },

  // 更新字辈排序
  updateZibeiOrder(id, sortOrder) {
    db.run('UPDATE zibei SET sort_order = ? WHERE id = ?', [sortOrder, id])
  }
}

export default GenealogyDB