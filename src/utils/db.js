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
      life_status TEXT,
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
      bf_rank TEXT,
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
      heir_note TEXT,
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
  target.run(`
    CREATE TABLE IF NOT EXISTS front_matters (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      title TEXT,
      author TEXT,
      text TEXT,
      sort_order INTEGER DEFAULT 0,
      images TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `)
  /* 族谱信息（书名与卷次 + 封面作者）：单例表，id 固定为 1 */
  target.run(`
    CREATE TABLE IF NOT EXISTS book_info (
      id INTEGER PRIMARY KEY,
      pu TEXT,
      spine_pu TEXT,
      juan TEXT,
      fang TEXT,
      tang TEXT,
      year TEXT,
      cover_author TEXT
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

/* 导入去重键：谱名 + 性别 + 代数（同名同性别同代视为疑似重复） */
function dedupeKey(p) {
  return `${String(p.name || '').trim()}|${p.gender}|${Math.floor(+p.generation || 1)}`
}

/* 在世状态归一：三态 '在世' / '已故' / ''（未填）；填了逝世日期即视为已故，其余按用户所选 */
function normalizeLifeStatus(status, deathDate) {
  if (deathDate != null && String(deathDate).trim() !== '') return '已故'
  const s = String(status == null ? '' : status).trim()
  return s === '在世' || s === '已故' ? s : ''
}

/* ===== 始祖分支导出辅助：以某人为根，沿亲子关系向下收集直系，再补配偶 ===== */
function readIdList(source, sql, params = []) {
  const stmt = source.prepare(sql)
  stmt.bind(params)
  const ids = []
  while (stmt.step()) ids.push(String(stmt.getAsObject().id))
  stmt.free()
  return ids
}

function collectBranchLineage(source, rootId) {
  const lineage = new Set([String(rootId)])
  let changed = true
  while (changed) {
    changed = false
    for (const pid of Array.from(lineage)) {
      for (const id of readIdList(source, 'SELECT child_id AS id FROM parent_child WHERE parent_id = ?', [pid])) {
        if (!lineage.has(id)) { lineage.add(id); changed = true }
      }
      for (const id of readIdList(source, 'SELECT id FROM persons WHERE father_id = ? OR mother_id = ?', [pid, pid])) {
        if (!lineage.has(id)) { lineage.add(id); changed = true }
      }
    }
  }
  return lineage
}

function collectBranchSpouses(source, lineage) {
  const spouses = new Set()
  const stmt = source.prepare('SELECT husband_id, wife_id FROM marriages')
  while (stmt.step()) {
    const row = stmt.getAsObject()
    const h = String(row.husband_id || '')
    const w = String(row.wife_id || '')
    if (lineage.has(h) && !lineage.has(w)) spouses.add(w)
    else if (lineage.has(w) && !lineage.has(h)) spouses.add(h)
  }
  stmt.free()
  return spouses
}

/* 读取导出文件里的分支标记（新格式）；老文件返回空集 */
function readBranchMeta(source) {
  const lineage = new Set()
  let rootId = null
  const tables = source.exec("SELECT name FROM sqlite_master WHERE type='table'")?.[0]?.values || []
  if (!tables.some(r => String(r[0]) === 'branch_meta')) return { lineage, rootId }
  const stmt = source.prepare('SELECT kind, person_id FROM branch_meta')
  while (stmt.step()) {
    const r = stmt.getAsObject()
    const id = String(r.person_id || '')
    if (!id) continue
    if (r.kind === 'root') rootId = id
    if (r.kind === 'lineage') lineage.add(id)
  }
  stmt.free()
  return { lineage, rootId }
}

/* 写 persons.排行（单行，仅改该列与 updated_at） */
function writeRank(personId, rankText) {
  db.run('UPDATE persons SET 排行 = ?, updated_at = ? WHERE id = ?', [
    rankText || null, new Date().toISOString(), personId
  ])
}

/* 解析 front_matters.images 字段 → 相对路径数组。
 * 兼容三种历史形态：JSON 数组字符串 / 单路径字符串 / 空 */
function parseFmImagePaths(raw) {
  if (!raw) return []
  const s = String(raw).trim()
  if (!s) return []
  try {
    const v = JSON.parse(s)
    if (Array.isArray(v)) return v.filter(x => typeof x === 'string' && x).map(String)
    if (typeof v === 'string' && v) return [v]
  } catch (e) { /* 非 JSON：当作单路径 */ }
  return [s]
}

/* 导出库时把谱首文页（像赞）引用的图片内嵌到 out 库的 photos 表。
 * 与人员照片共用 photos 表，file_name = 文页 images 里存的相对路径，私版/在线库无照片目录也能显示。 */
async function embedFmPhotos(out, reader) {
  let rows = []
  try { rows = out.exec("SELECT images FROM front_matters WHERE images IS NOT NULL AND TRIM(images) != ''") } catch (e) { return }
  if (!rows.length) return
  const ins = out.prepare('INSERT INTO photos (file_name, photo_data) VALUES (?,?)')
  for (const r of rows[0].values) {
    for (const path of parseFmImagePaths(r[0])) {
      try {
        const dataUrl = await reader(path)
        if (dataUrl) ins.run([path, String(dataUrl)])
      } catch (e) { /* 读不到的图跳过 */ }
    }
  }
  ins.free()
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
      /* 谱首文页表（旧库迁移：init/openFile/loadOnlineDb 都会走这里） */
      db.run(`
        CREATE TABLE IF NOT EXISTS front_matters (
          id TEXT PRIMARY KEY,
          kind TEXT NOT NULL,
          title TEXT,
          author TEXT,
          text TEXT,
          sort_order INTEGER DEFAULT 0,
          images TEXT,
          created_at TEXT DEFAULT (datetime('now')),
          updated_at TEXT DEFAULT (datetime('now'))
        )
      `)
      /* 族谱信息表：单例，id 固定为 1 */
      db.run(`
        CREATE TABLE IF NOT EXISTS book_info (
          id INTEGER PRIMARY KEY,
          pu TEXT,
          spine_pu TEXT,
          juan TEXT,
          fang TEXT,
          tang TEXT,
          year TEXT,
          cover_author TEXT
        )
      `)
      /* 旧库迁移：book_info 尚无行、front_matters 有 tang 时，把堂号搬过去并删旧行 */
      const hasInfo = db.exec('SELECT 1 FROM book_info LIMIT 1').length > 0
      if (!hasInfo) {
        const tangRows = db.exec("SELECT text FROM front_matters WHERE kind = 'tang' ORDER BY sort_order, rowid LIMIT 1")
        const tang = tangRows[0]?.values[0][0]
        if (typeof tang === 'string' && tang.trim()) {
          db.run('INSERT INTO book_info (id, tang) VALUES (1, ?)', [tang])
          db.run("DELETE FROM front_matters WHERE kind = 'tang'")
        }
      }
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
    /* 像赞配图内嵌：文页 images 引用的图片随库带走 */
    await embedFmPhotos(out, reader)

    const cnt = out.exec('SELECT COUNT(*) FROM persons')
    const maxGen = out.exec('SELECT MAX(generation) FROM persons')
    const personCount = cnt.length ? +cnt[0].values[0][0] : 0
    const realEnd = maxGen.length && maxGen[0].values[0][0] != null ? +maxGen[0].values[0][0] : lo
    const data = out.export()
    out.close()
    return { data, personCount, genStart: lo, genEnd: realEnd }
  },

  /* 始祖分支预览：直系后代 + 配偶，用于导出弹窗人数/代数提示 */
  getBranchInfo(rootId) {
    if (!db) throw new Error('数据库未加载')
    const rid = String(rootId)
    const exists = db.exec('SELECT id FROM persons WHERE id = ?', [rid])
    if (!exists.length || !exists[0].values.length) throw new Error('所选始祖不存在')
    const lineage = collectBranchLineage(db, rid)
    const spouses = collectBranchSpouses(db, lineage)
    const ids = new Set([...lineage, ...spouses])
    const rows = this.getAllPersons().filter(p => ids.has(String(p.id)))
    const gens = rows.map(p => Math.floor(+p.generation || 1))
    return {
      rootId: rid,
      personCount: rows.length,
      lineageCount: lineage.size,
      spouseCount: spouses.size,
      genMin: gens.length ? Math.min(...gens) : 1,
      genMax: gens.length ? Math.max(...gens) : 1
    }
  },

  /* 按始祖导出分支 .db：根 + 全部直系后代 + 各自配偶；写入 branch_meta 供导入识别 */
  async exportBranchDb({ rootId, readPhoto } = {}) {
    if (!db) throw new Error('数据库未加载')
    const rid = String(rootId)
    const rootCheck = db.exec('SELECT id, name FROM persons WHERE id = ?', [rid])
    if (!rootCheck.length || !rootCheck[0].values.length) throw new Error('所选始祖不存在')
    const rootName = String(rootCheck[0].values[0][1] || '未命名')

    const SQL = await initSqlJs({ locateFile: file => wasmUrl })
    const out = new SQL.Database(db.export())
    try {
      const lineage = collectBranchLineage(out, rid)
      const spouses = collectBranchSpouses(out, lineage)
      const keep = new Set([...lineage, ...spouses])
      const marks = Array.from(keep, () => '?').join(',')
      out.run(`DELETE FROM persons WHERE id NOT IN (${marks})`, Array.from(keep))
      out.run('DELETE FROM parent_child WHERE parent_id NOT IN (SELECT id FROM persons) OR child_id NOT IN (SELECT id FROM persons)')
      out.run('DELETE FROM marriages WHERE husband_id NOT IN (SELECT id FROM persons) OR wife_id NOT IN (SELECT id FROM persons)')

      /* 始祖与外来配偶在分支内都是"顶层"，清掉范围外父母引用 */
      for (const id of [rid, ...spouses]) {
        out.run('DELETE FROM parent_child WHERE child_id = ?', [id])
        out.run(`UPDATE persons SET father_id = NULL, mother_id = NULL, bf_id = NULL, jt_id = NULL WHERE id = ?`, [id])
      }
      /* 外来配偶与直系配偶同代：导入后代数重算时一起平移 */
      for (const sid of spouses) {
        const mStmt = out.prepare('SELECT husband_id, wife_id FROM marriages WHERE husband_id = ? OR wife_id = ?')
        mStmt.bind([sid, sid])
        let partner = null
        while (mStmt.step()) {
          const m = mStmt.getAsObject()
          const h = String(m.husband_id || '')
          const w = String(m.wife_id || '')
          if (lineage.has(h) && w === sid) partner = h
          else if (lineage.has(w) && h === sid) partner = w
        }
        mStmt.free()
        if (partner) {
          out.run('UPDATE persons SET generation = (SELECT generation FROM persons WHERE id = ?) WHERE id = ?', [partner, sid])
        }
      }

      /* 照片内嵌 */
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
      /* 像赞配图内嵌 */
      await embedFmPhotos(out, reader)

      /* 分支标记：root 为挂接点，lineage 为不可当作配偶挂接的直系人员 */
      out.run('CREATE TABLE IF NOT EXISTS branch_meta (kind TEXT NOT NULL, person_id TEXT NOT NULL)')
      const meta = out.prepare('INSERT INTO branch_meta (kind, person_id) VALUES (?, ?)')
      meta.run(['root', rid])
      for (const lid of lineage) meta.run(['lineage', lid])
      meta.free()

      const gens = out.exec('SELECT generation FROM persons')
      const genList = gens.length ? gens[0].values.map(r => Math.floor(+r[0] || 1)) : [1]
      const cnt = out.exec('SELECT COUNT(*) FROM persons')
      const personCount = cnt.length ? +cnt[0].values[0][0] : 0
      const data = out.export()
      return { data, personCount, genStart: Math.min(...genList), genEnd: Math.max(...genList), rootId: rid, rootName }
    } finally {
      out.close()
    }
  },

  /* ============ 导入合并：读取子集 .db（只读预览，不改当前库） ============ */
  async inspectImportDb(buffer) {
    const SQL = await initSqlJs({ locateFile: file => wasmUrl })
    let incoming
    try {
      incoming = new SQL.Database(new Uint8Array(buffer))
    } catch (e) {
      throw new Error('无法读取该 .db 文件')
    }
    try {
      const tableNames = (incoming.exec("SELECT name FROM sqlite_master WHERE type='table'")?.[0]?.values || [])
        .map(r => String(r[0]))
      if (!tableNames.includes('persons')) throw new Error('文件中没有 persons 表，不是有效的族谱数据库')

      const persons = []
      const pStmt = incoming.prepare('SELECT * FROM persons')
      while (pStmt.step()) persons.push(pStmt.getAsObject())
      pStmt.free()
      if (!persons.length) throw new Error('导入文件中没有人员数据')

      const ids = new Set(persons.map(p => String(p.id)))
      const childIds = new Set()
      if (tableNames.includes('parent_child')) {
        const cStmt = incoming.prepare('SELECT parent_id, child_id FROM parent_child')
        while (cStmt.step()) {
          const rel = cStmt.getAsObject()
          if (ids.has(String(rel.parent_id))) childIds.add(String(rel.child_id))
        }
        cStmt.free()
      }
      persons.forEach(p => {
        if (p.father_id && ids.has(String(p.father_id))) childIds.add(String(p.id))
        if (p.mother_id && ids.has(String(p.mother_id))) childIds.add(String(p.id))
      })

      /* 外来配偶没有本集内的父母，不能当作顶层人员挂接 */
      const outsideSpouseIds = new Set()
      if (tableNames.includes('marriages')) {
        const mStmt = incoming.prepare('SELECT husband_id, wife_id FROM marriages')
        while (mStmt.step()) {
          const m = mStmt.getAsObject()
          const h = String(m.husband_id || '')
          const w = String(m.wife_id || '')
          if (!ids.has(h) || !ids.has(w)) continue
          const hHasParent = childIds.has(h)
          const wHasParent = childIds.has(w)
          if (!wHasParent) outsideSpouseIds.add(w)
          if (!hHasParent && childIds.has(w)) outsideSpouseIds.add(h)
        }
        mStmt.free()
      }
      const meta = readBranchMeta(incoming)
      const roots = persons
        .filter(p => {
          const id = String(p.id)
          if (childIds.has(id)) return false
          if (meta.lineage.size) return meta.lineage.has(id)
          return !outsideSpouseIds.has(id)
        })
        .map(p => ({ id: String(p.id), name: p.name || '未命名', generation: Math.floor(+p.generation || 1) }))

      let photoCount = 0
      if (tableNames.includes('photos')) {
        const r = incoming.exec('SELECT COUNT(*) FROM photos')
        photoCount = r.length ? +r[0].values[0][0] : 0
      }

      /* 族谱信息 / 谱首文页统计：供导入对话框提示用户本集携带的谱级内容 */
      let bookInfoCount = 0
      if (tableNames.includes('book_info')) {
        const r = incoming.exec('SELECT * FROM book_info WHERE id = 1')
        if (r.length && r[0].values.length) {
          const row = r[0].values[0]
          /* 第 0 列是 id=1，不计入；统计有内容的字段（pu/spine_pu/juan/fang/tang/year/cover_author） */
          bookInfoCount = row.slice(1).filter(v => v != null && String(v).trim() !== '').length
        }
      }
      let frontMatterCount = 0
      if (tableNames.includes('front_matters')) {
        const r = incoming.exec('SELECT COUNT(*) FROM front_matters')
        frontMatterCount = r.length ? +r[0].values[0][0] : 0
      }

      const duplicates = []
      if (db) {
        const existing = this.getAllPersons()
        const byId = new Map(existing.map(p => [String(p.id), p]))
        const byKey = new Map()
        existing.forEach(p => {
          const key = dedupeKey(p)
          if (!byKey.has(key)) byKey.set(key, p)
        })
        persons.forEach(p => {
          const idHit = byId.get(String(p.id))
          const hit = idHit || byKey.get(dedupeKey(p))
          if (hit) {
            duplicates.push({
              id: String(p.id),
              name: p.name || '未命名',
              gender: p.gender,
              generation: Math.floor(+p.generation || 1),
              existingId: String(hit.id),
              existingName: hit.name || '未命名',
              reason: idHit ? 'ID 相同' : '同名同性别同代'
            })
          }
        })
      }

      const gens = persons.map(p => Math.floor(+p.generation || 1))
      return {
        personCount: persons.length,
        genMin: Math.min(...gens),
        genMax: Math.max(...gens),
        roots,
        photoCount,
        bookInfoCount,
        frontMatterCount,
        duplicates,
        hasBranchMeta: meta.lineage.size > 0
      }
    } finally {
      incoming.close()
    }
  },

  /* ============ 导入合并：事务内映射到新 ID、挂接到目标、递归重算代数 ============ */
  async importAndMergeDb({ buffer, targetPersonId, duplicatePolicy = {} }) {
    if (!db) throw new Error('当前族谱未加载')
    if (dbSource === 'online') throw new Error('在线库只读，请打开本地族谱后再合并')

    const tStmt = db.prepare('SELECT * FROM persons WHERE id = ?')
    tStmt.bind([targetPersonId])
    let target = null
    if (tStmt.step()) target = tStmt.getAsObject()
    tStmt.free()
    if (!target) throw new Error('插入目标人员不存在')

    const SQL = await initSqlJs({ locateFile: file => wasmUrl })
    let incoming
    try {
      incoming = new SQL.Database(new Uint8Array(buffer))
    } catch (e) {
      throw new Error('无法读取该 .db 文件')
    }

    try {
      const tableNames = (incoming.exec("SELECT name FROM sqlite_master WHERE type='table'")?.[0]?.values || [])
        .map(r => String(r[0]))
      if (!tableNames.includes('persons')) throw new Error('文件中没有 persons 表，不是有效的族谱数据库')

      const readAll = (sql) => {
        const s = incoming.prepare(sql)
        const rows = []
        while (s.step()) rows.push(s.getAsObject())
        s.free()
        return rows
      }
      const inPersons = readAll('SELECT * FROM persons')
      const inPC = tableNames.includes('parent_child') ? readAll('SELECT * FROM parent_child') : []
      const inMarriages = tableNames.includes('marriages') ? readAll('SELECT * FROM marriages') : []
      const inPhotos = tableNames.includes('photos') ? readAll('SELECT file_name, photo_data FROM photos') : []
      const inZibei = tableNames.includes('zibei') ? readAll('SELECT name, sort_order FROM zibei') : []
      const inBookInfo = tableNames.includes('book_info') ? readAll('SELECT * FROM book_info WHERE id = 1') : []
      const inFrontMatters = tableNames.includes('front_matters')
        ? readAll('SELECT kind, title, author, text, images, sort_order FROM front_matters ORDER BY sort_order, rowid')
        : []
      const meta = readBranchMeta(incoming)
      const inIds = new Set(inPersons.map(p => String(p.id)))

      /* 外来配偶：本集内没有父母，但通过婚姻挂在直系成员名下，绝不能当顶层挂接 */
      const childIds = new Set()
      for (const rel of inPC) {
        if (inIds.has(String(rel.parent_id)) && inIds.has(String(rel.child_id))) {
          childIds.add(String(rel.child_id))
        }
      }
      inPersons.forEach(p => {
        if (p.father_id && inIds.has(String(p.father_id))) childIds.add(String(p.id))
        if (p.mother_id && inIds.has(String(p.mother_id))) childIds.add(String(p.id))
      })
      const outsideSpouseIds = new Set()
      for (const m of inMarriages) {
        const h = String(m.husband_id || '')
        const w = String(m.wife_id || '')
        if (!inIds.has(h) || !inIds.has(w)) continue
        if (!childIds.has(w)) outsideSpouseIds.add(w)
        if (!childIds.has(h) && childIds.has(w)) outsideSpouseIds.add(h)
      }
      const isLineage = (oldId) => meta.lineage.size
        ? meta.lineage.has(String(oldId))
        : !outsideSpouseIds.has(String(oldId))

      /* 去重：ID 命中或同名同性别同代 → 默认跳过并映射到库内人员；policy='import' 强制导入 */
      const existing = this.getAllPersons()
      const byId = new Map(existing.map(p => [String(p.id), p]))
      const byKey = new Map()
      existing.forEach(p => {
        const key = dedupeKey(p)
        if (!byKey.has(key)) byKey.set(key, p)
      })
      const idMap = new Map()
      const addedRecords = []
      let skipped = 0
      inPersons.forEach(p => {
        const oid = String(p.id)
        const idHit = byId.get(oid)
        const hit = idHit || byKey.get(dedupeKey(p))
        if (hit && duplicatePolicy[oid] !== 'import') {
          idMap.set(oid, String(hit.id))
          skipped++
        } else {
          const newId = uuidv4()
          idMap.set(oid, newId)
          addedRecords.push({ old: p, newId })
        }
      })
      const newIds = new Set(addedRecords.map(r => r.newId))
      const now = new Date().toISOString()
      let warnings = 0

      db.run('BEGIN TRANSACTION')
      try {
        /* 1. 人员：一律新 UUID，父/母字段先置空，稍后按映射回填 */
        const insPerson = db.prepare(`
          INSERT INTO persons (id, name, hui, gender, generation, birth_date, death_date, life_status, age_at_death,
            burial_place, tomb_address, tomb_lng, tomb_lat, zibei, zi, hao, 排行, father_id, mother_id,
            bf_id, bf_rank, jt_id, parent_relationship, family_relationship, occupation, official_title, education,
            achievements, evaluation, bio, photo_path, shang, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        const fieldRefs = []
        for (const { old, newId } of addedRecords) {
          insPerson.run([
            newId, old.name || null, old.hui || null, old.gender || null, Math.floor(+old.generation || 1),
            old.birth_date || null, old.death_date || null,
            normalizeLifeStatus(old.life_status, old.death_date),
            old.age_at_death != null ? +old.age_at_death : null,
            old.burial_place || null, old.tomb_address || null,
            old.tomb_lng != null ? +old.tomb_lng : null,
            old.tomb_lat != null ? +old.tomb_lat : null,
            old.zibei || null, old.zi || null, old.hao || null, old['排行'] || null,
            null, null, null, old.bf_rank || null, null,
            old.parent_relationship || null, old.family_relationship || null,
            old.occupation || null, old.official_title || null, old.education || null,
            old.achievements || null, old.evaluation || null, old.bio || null,
            old.photo_path || null, old.shang ? 1 : 0, now, now
          ])
          fieldRefs.push({
            newId,
            father_id: old.father_id ? idMap.get(String(old.father_id)) || null : null,
            mother_id: old.mother_id ? idMap.get(String(old.mother_id)) || null : null,
            bf_id: old.bf_id ? idMap.get(String(old.bf_id)) || null : null,
            jt_id: old.jt_id ? idMap.get(String(old.jt_id)) || null : null
          })
        }
        insPerson.free()

        /* 2. 亲子关系：按 ID 映射重建，跳过重复与冲突（唯一父/母） */
        const insPc = db.prepare('INSERT INTO parent_child (id, parent_id, child_id, relation_type, sort_order) VALUES (?, ?, ?, ?, ?)')
        const parentGender = new Map(inPersons.map(p => [String(p.id), p.gender]))
        for (const rel of inPC) {
          const pid = idMap.get(String(rel.parent_id))
          const cid = idMap.get(String(rel.child_id))
          if (!pid || !cid) continue
          let dup = db.prepare('SELECT id FROM parent_child WHERE parent_id = ? AND child_id = ?')
          dup.bind([pid, cid])
          const exists = dup.step()
          dup.free()
          if (exists) continue
          let rtype = rel.relation_type
          if (rtype !== 'father' && rtype !== 'mother') {
            rtype = parentGender.get(String(rel.parent_id)) === 'F' ? 'mother' : 'father'
          }
          if (rtype === 'father' || rtype === 'mother') {
            dup = db.prepare('SELECT id FROM parent_child WHERE child_id = ? AND relation_type = ? LIMIT 1')
            dup.bind([cid, rtype])
            const conflict = dup.step()
            dup.free()
            if (conflict) { warnings++; continue }
          }
          let orderQ = db.prepare('SELECT MAX(sort_order) FROM parent_child WHERE parent_id = ?')
          orderQ.bind([pid])
          let order = 0
          if (orderQ.step()) order = +orderQ.get()[0] || 0
          orderQ.free()
          insPc.run([uuidv4(), pid, cid, rtype, order + 1])
        }
        insPc.free()

        /* 3. 婚姻关系：按映射重建，夫妻都在映射内才导入 */
        const insMar = db.prepare('INSERT INTO marriages (id, husband_id, wife_id, marriage_order, marriage_date, marriage_type) VALUES (?, ?, ?, ?, ?, ?)')
        for (const m of inMarriages) {
          const h = idMap.get(String(m.husband_id))
          const w = idMap.get(String(m.wife_id))
          if (!h || !w) continue
          const dup = db.prepare('SELECT id FROM marriages WHERE husband_id = ? AND wife_id = ?')
          dup.bind([h, w])
          const exists = dup.step()
          dup.free()
          if (exists) continue
          insMar.run([uuidv4(), h, w, +m.marriage_order || 1, m.marriage_date || null, m.marriage_type || null])
        }
        insMar.free()

        /* 4. 内嵌照片与字辈：仅补库内缺失项 */
        const photoPaths = new Map()
        inPhotos.forEach(ph => {
          const key = String(ph.file_name)
          if (!photoPaths.has(key)) photoPaths.set(key, String(ph.photo_data))
        })
        const insPhoto = db.prepare('INSERT INTO photos (file_name, photo_data) VALUES (?, ?)')
        for (const { old } of addedRecords) {
          const path = old.photo_path
          if (!path || !photoPaths.has(String(path))) continue
          const dup = db.prepare('SELECT id FROM photos WHERE file_name = ? LIMIT 1')
          dup.bind([String(path)])
          const exists = dup.step()
          dup.free()
          if (!exists) insPhoto.run([String(path), photoPaths.get(String(path))])
        }
        insPhoto.free()
        const insZibei = db.prepare('INSERT INTO zibei (name, sort_order) VALUES (?, ?)')
        for (const z of inZibei) {
          if (!z.name) continue
          const dup = db.prepare('SELECT id FROM zibei WHERE name = ?')
          dup.bind([z.name])
          const exists = dup.step()
          dup.free()
          if (!exists) insZibei.run([z.name, +z.sort_order || 0])
        }
        insZibei.free()

        /* 4b. 族谱信息：当前库有值的字段保留，留空的用导入集补齐（主谱优先） */
        let bookInfoFilled = 0
        if (inBookInfo.length) {
          db.run('INSERT OR IGNORE INTO book_info (id) VALUES (1)')
          const src = inBookInfo[0]
          const cols = ['pu', 'spine_pu', 'juan', 'fang', 'tang', 'year', 'cover_author']
          const filled = {}
          for (const c of cols) {
            const inVal = String(src[c] == null ? '' : src[c]).trim()
            if (!inVal) continue
            const curStmt = db.prepare(`SELECT ${c} FROM book_info WHERE id = 1`)
            let curVal = ''
            if (curStmt.step()) curVal = String(curStmt.get()[0] || '')
            curStmt.free()
            if (!curVal.trim()) filled[c] = inVal
          }
          const keys = Object.keys(filled)
          if (keys.length) {
            db.run(`UPDATE book_info SET ${keys.map(c => `${c} = ?`).join(', ')} WHERE id = 1`,
              keys.map(c => filled[c]))
            bookInfoFilled = keys.length
          }
        }

        /* 4c. 谱首文页：按「类型 + 标题」去重追加，撞车的保留当前库，新条目接在末尾。
         * 像赞配图：新增文页 images 引用的图片，从导入集 photos 表（base64 内嵌）写回当前库，供私版/无目录环境显示。 */
        let frontMattersAdded = 0
        let fmPhotosAdded = 0
        if (inFrontMatters.length) {
          const existStmt = db.prepare('SELECT kind, title FROM front_matters')
          const existKeys = new Set()
          while (existStmt.step()) {
            const r = existStmt.getAsObject()
            existKeys.add(`${r.kind}\u0000${String(r.title || '')}`)
          }
          existStmt.free()
          const ordStmt = db.prepare('SELECT MAX(sort_order) AS m FROM front_matters')
          let maxOrder = 0
          if (ordStmt.step()) maxOrder = +ordStmt.get()[0] || 0
          ordStmt.free()
          const insFm = db.prepare(
            `INSERT INTO front_matters (id, kind, title, author, text, sort_order, images, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          for (const f of inFrontMatters) {
            const key = `${f.kind}\u0000${String(f.title || '')}`
            if (existKeys.has(key)) continue
            const id = uuidv4()
            const at = new Date().toISOString()
            insFm.run([id, f.kind, f.title || null, f.author || null, f.text || null,
              ++maxOrder, f.images || null, at, at])
            /* 像赞配图：images 里的相对路径 → 从导入集 photos 取 base64 写回当前库 */
            for (const p of parseFmImagePaths(f.images)) {
              if (!photoPaths.has(p)) continue
              const dup = db.prepare('SELECT id FROM photos WHERE file_name = ? LIMIT 1')
              dup.bind([p]); const exists = dup.step(); dup.free()
              if (!exists) { db.run('INSERT INTO photos (file_name, photo_data) VALUES (?, ?)', [p, photoPaths.get(p)]); fmPhotosAdded++ }
            }
            existKeys.add(key)
            frontMattersAdded++
          }
          insFm.free()
        }

        /* 5. 父/母字段双轨回填：优先取实际写入的 parent_child */
        for (const ref of fieldRefs) {
          const s = db.prepare('SELECT parent_id, relation_type FROM parent_child WHERE child_id = ?')
          s.bind([ref.newId])
          while (s.step()) {
            const r = s.getAsObject()
            if (r.relation_type === 'father') ref.father_id = r.parent_id
            if (r.relation_type === 'mother') ref.mother_id = r.parent_id
          }
          s.free()
        }
        const updRefs = db.prepare('UPDATE persons SET father_id = ?, mother_id = ?, bf_id = ?, jt_id = ?, updated_at = ? WHERE id = ?')
        for (const ref of fieldRefs) {
          updRefs.run([ref.father_id, ref.mother_id, ref.bf_id, ref.jt_id, now, ref.newId])
        }
        updRefs.free()

        /* 6. 顶层人员挂到目标名下：只挂直系根，配偶由 marriages 承载 */
        const roots = addedRecords.filter(r => {
          const oid = String(r.old.id)
          if (childIds.has(oid)) return false
          if (meta.lineage.size) {
            return meta.rootId ? oid === meta.rootId : meta.lineage.has(oid)
          }
          return isLineage(oid)
        })
        const relType = target.gender === 'F' ? 'mother' : 'father'
        const field = relType === 'mother' ? 'mother_id' : 'father_id'
        const updRoot = db.prepare(`UPDATE persons SET ${field} = ?, updated_at = ? WHERE id = ?`)
        for (const r of roots) {
          const res = this.addParentChild(targetPersonId, r.newId, relType)
          if (!res.ok && res.reason !== 'exists') warnings++
          updRoot.run([targetPersonId, now, r.newId])
        }
        updRoot.free()

        /* 7. 代数重算：从挂接点/已有父辈向下，只走新导入人员 */
        const entryMap = new Map()
        for (const r of addedRecords) {
          const s = db.prepare('SELECT parent_id, relation_type FROM parent_child WHERE child_id = ?')
          s.bind([r.newId])
          while (s.step()) {
            const rel = s.getAsObject()
            const pid = String(rel.parent_id)
            if (newIds.has(pid)) continue
            if (!entryMap.has(r.newId) || rel.relation_type === 'father') entryMap.set(r.newId, pid)
          }
          s.free()
        }
        let minGen = Infinity
        let maxGen = 0
        const walk = (id, gen) => {
          db.run('UPDATE persons SET generation = ?, updated_at = ? WHERE id = ?', [gen, now, id])
          if (gen < minGen) minGen = gen
          if (gen > maxGen) maxGen = gen
          const s = db.prepare('SELECT child_id FROM parent_child WHERE parent_id = ?')
          s.bind([id])
          const kids = []
          while (s.step()) kids.push(String(s.getAsObject().child_id))
          s.free()
          for (const kid of kids) if (newIds.has(kid)) walk(kid, gen + 1)
        }
        for (const [id, pid] of entryMap) {
          const s = db.prepare('SELECT generation FROM persons WHERE id = ?')
          s.bind([pid])
          let pg = 1
          if (s.step()) pg = Math.floor(+s.getAsObject().generation || 1)
          s.free()
          walk(id, pg + 1)
        }

        /* 7b. 外来配偶代数跟随直系配偶一起平移，不再被当作下一代 */
        const genOf = (personId) => {
          const s = db.prepare('SELECT generation FROM persons WHERE id = ?')
          s.bind([personId])
          let g = 1
          if (s.step()) g = Math.floor(+s.getAsObject().generation || 1)
          s.free()
          return g
        }
        for (const m of inMarriages) {
          const hOld = String(m.husband_id || '')
          const wOld = String(m.wife_id || '')
          const h = idMap.get(hOld)
          const w = idMap.get(wOld)
          if (!h || !w) continue
          const hLineage = isLineage(hOld)
          const wLineage = isLineage(wOld)
          if (hLineage && !wLineage && newIds.has(w)) {
            db.run('UPDATE persons SET generation = ?, updated_at = ? WHERE id = ?', [genOf(h), now, w])
          } else if (wLineage && !hLineage && newIds.has(h)) {
            db.run('UPDATE persons SET generation = ?, updated_at = ? WHERE id = ?', [genOf(w), now, h])
          }
        }

        /* 8. 排行重算：目标、导入分支内的父节点，以及出继者的本生父房
         * （本生父房需按 bf_rank 占位，纠正出继导致的在房兄弟排行顺延） */
        const parents = new Set([targetPersonId])
        for (const r of addedRecords) {
          const s = db.prepare('SELECT parent_id FROM parent_child WHERE child_id = ?')
          s.bind([r.newId])
          while (s.step()) {
            const pid = String(s.getAsObject().parent_id)
            if (newIds.has(pid)) parents.add(pid)
          }
          s.free()
          const bf = r.old.bf_id ? idMap.get(String(r.old.bf_id)) : null
          if (bf) parents.add(String(bf))
        }
        for (const pid of parents) this.recalcRanksByParent(pid)

        db.run('COMMIT')
        incoming.close()
        return {
          added: addedRecords.length,
          skipped,
          rootsAttached: roots.length,
          genRange: [Number.isFinite(minGen) ? minGen : 1, maxGen || 1],
          warnings,
          bookInfoFilled,
          frontMattersAdded,
          fmPhotosAdded
        }
      } catch (e) {
        try { db.run('ROLLBACK') } catch (_) { /* 事务未开启时忽略 */ }
        throw e
      }
    } finally {
      try { incoming.close() } catch (_) { /* 已关闭时忽略 */ }
    }
  },

  // 打开本地文件：externalHandle 由「选文件夹」流程提供；不传则退回选文件（兼容旧调用）
  async openFile(externalHandle) {
    if (!window.showOpenFilePicker && !externalHandle) {
      alert('您的浏览器不支持直接打开本地文件，请使用 Chrome 或 Edge 浏览器（版本 86+）')
      return false
    }

    try {
      let handle = externalHandle
      if (!handle) {
        ;[handle] = await window.showOpenFilePicker({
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
      }
      fileHandle = handle

      const file = await handle.getFile()
      const buffer = await file.arrayBuffer()

      const SQL = await initSqlJs({ locateFile: file => wasmUrl })
      db = new SQL.Database(new Uint8Array(buffer))

      // 确保新表存在（旧数据库迁移）
      this.ensureTables()
      // 确保所有必需列存在（旧库自动补列，含 bf_id/bf_rank/jt_id）
      this.ensureTableColumns()
      // 唯一父/母清洗（修复历史双挂：同一人多条母亲/父亲关系只保留一条）
      this.normalizeUniqueParents()

      // 本地库来源标记：若句柄由外部传入（选文件夹流程），目录句柄由上层设置，此处不清除
      dbSource = 'local'
      if (!externalHandle) {
        photosDirHandle = null
        dbDirectoryHandle = null
      }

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
  // 在线库为受限内容：需带登录 token（服务端校验 perm.view，未登录 401 / 无权限 403）
  async loadOnlineDb(url, token = '') {
    const headers = token ? { Authorization: 'Bearer ' + token } : {}
    const res = await fetch(url, { cache: 'no-cache', headers })
    if (res.status === 401) throw new Error('请先登录后再查看族谱')
    if (res.status === 403) throw new Error('暂无族谱查看权限，请联系站长开通')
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

  // 设置族谱文件夹句柄（由打开/新建流程调用）
  // 只"检测"同级 photos 是否存在，不自动创建 —— 是否创建交给上层按场景决定
  // 返回 true 表示 photos 已存在
  async setDirectoryHandle(dirHandle) {
    dbDirectoryHandle = dirHandle
    try {
      photosDirHandle = await dirHandle.getDirectoryHandle('photos', { create: false })
      return true
    } catch (e) {
      photosDirHandle = null
      return false
    }
  },

  // 重新探测同级 photos 是否存在（创建后刷新句柄用），只读不创建
  async hasPhotosFolder() {
    if (!dbDirectoryHandle) return false
    try {
      photosDirHandle = await dbDirectoryHandle.getDirectoryHandle('photos', { create: false })
      return true
    } catch (e) {
      photosDirHandle = null
      return false
    }
  },

  // 库中有照片记录的人数（打开库时据此判断是否需要提示 photos 缺失）
  getPhotoRecordCount() {
    if (!db) return 0
    try {
      const r = db.exec("SELECT COUNT(*) FROM persons WHERE photo_path IS NOT NULL AND TRIM(photo_path) != ''")
      return r.length && r[0].values.length ? +r[0].values[0][0] || 0 : 0
    } catch (e) {
      return 0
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

  // 另存为：选择族谱文件夹，在其中创建/覆盖 .db（目录句柄与照片保持同级）
  async saveAsFile() {
    if (!window.showDirectoryPicker) {
      alert('您的浏览器不支持目录选择功能，请使用 Chrome 或 Edge 浏览器')
      return false
    }
    try {
      const dirHandle = await window.showDirectoryPicker()
      return await this.saveToFolder(dirHandle, 'genealogy.db')
    } catch (e) {
      return false
    }
  },

  // 在指定文件夹内创建/写入数据库文件，并绑定该文件夹为照片根目录
  async saveToFolder(dirHandle, fileName = 'genealogy.db') {
    if (!db) {
      alert('没有可保存的数据')
      return false
    }
    if (dbSource === 'online') {
      alert('当前展示的是在线库（只读）。请新建本地族谱后再保存。')
      return false
    }
    try {
      fileHandle = await dirHandle.getFileHandle(fileName, { create: true })
      await this.setDirectoryHandle(dirHandle)
      const writable = await fileHandle.createWritable()
      const data = db.export()
      await writable.write(data)
      await writable.close()
      return true
    } catch (err) {
      console.error('保存失败:', err)
      alert('保存失败，请确保您对该文件夹有写入权限')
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
        { name: 'life_status', sql: 'ALTER TABLE persons ADD COLUMN life_status TEXT' },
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
        { name: 'bf_rank', sql: 'ALTER TABLE persons ADD COLUMN bf_rank TEXT' },
        { name: 'jt_id', sql: 'ALTER TABLE persons ADD COLUMN jt_id TEXT' },
        { name: 'heir_note', sql: 'ALTER TABLE persons ADD COLUMN heir_note TEXT' }
      ]

      let lifeStatusAdded = false
      requiredColumns.forEach(col => {
        if (!existingColumns.has(col.name)) {
          try {
            db.run(col.sql)
            console.log(`已添加列: ${col.name}`)
            if (col.name === 'life_status') lifeStatusAdded = true
          } catch (e) {
            // 列可能已存在，忽略错误
          }
        }
      })

      /* 新加 life_status 时回填存量：有逝世日期 → 已故；无 → 留空（未填，由用户补录） */
      if (lifeStatusAdded) {
        try {
          db.run(`UPDATE persons SET life_status = '已故'
                  WHERE (life_status IS NULL OR life_status = '')
                    AND death_date IS NOT NULL AND TRIM(death_date) != ''`)
        } catch (e) {
          console.error('回填 life_status 失败:', e)
        }
      }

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
      INSERT INTO persons (id, name, hui, gender, generation, birth_date, death_date, life_status, age_at_death, burial_place, tomb_address, tomb_lng, tomb_lat, zibei, zi, hao, 排行, father_id, mother_id, bf_id, bf_rank, jt_id, parent_relationship, family_relationship, occupation, official_title, education, achievements, evaluation, bio, photo_path, shang, heir_note, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      id,
      person.name || null,
      person.hui || null,
      person.gender || null,
      person.generation || 1,
      person.birth_date || null,
      person.death_date || null,
      normalizeLifeStatus(person.life_status, person.death_date),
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
      person.bf_rank || null,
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
      person.heir_note || null,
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
      SET name = ?, hui = ?, gender = ?, generation = ?, birth_date = ?, death_date = ?, life_status = ?, age_at_death = ?, burial_place = ?, tomb_address = ?, tomb_lng = ?, tomb_lat = ?, zibei = ?, zi = ?, hao = ?, 排行 = ?, father_id = ?, mother_id = ?, bf_id = ?, bf_rank = ?, jt_id = ?, parent_relationship = ?, family_relationship = ?, occupation = ?, official_title = ?, education = ?, achievements = ?, evaluation = ?, bio = ?, photo_path = ?, shang = ?, heir_note = ?, updated_at = ?
      WHERE id = ?
    `, [
      person.name || null,
      person.hui || null,
      person.gender || null,
      person.generation,
      person.birth_date || null,
      person.death_date || null,
      normalizeLifeStatus(person.life_status, person.death_date),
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
      person.bf_rank || null,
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
      person.heir_note || null,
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

  /* 按关键词搜索人员：谱名/名讳/字/号/字辈/葬地/墓地地址/履历。
   * 数据量千级以内，直接内存过滤即可；命中项附带父名，便于结果列表区分同名。 */
  searchPersons(keyword) {
    const kw = String(keyword || '').trim().toLowerCase()
    if (!kw) return []
    const persons = this.getAllPersons()
    const nameById = new Map(persons.map(p => [String(p.id), p.name]))
    const FIELDS = [
      ['name', '谱名'], ['hui', '名讳'], ['zi', '字'], ['hao', '号'],
      ['zibei', '字辈'], ['burial_place', '葬地'], ['tomb_address', '墓地地址'], ['bio', '履历']
    ]
    const out = []
    persons.forEach(p => {
      for (const [key, label] of FIELDS) {
        const v = p[key]
        if (v && String(v).toLowerCase().includes(kw)) {
          out.push({
            ...p,
            matchField: key,
            matchLabel: label,
            father_name: p.father_id ? (nameById.get(String(p.father_id)) || '') : ''
          })
          return   // 一人只出一条，按优先级取首个命中的字段
        }
      }
    })
    return out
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
   *
   * 出继/出养占位：本生父房重算时，出继出去的儿子虽不在本房树上，仍按 bf_rank 占一个男丁序号，
   * 使留在房的兄弟顺延——例：三子中次子出继，在房的长子、三子应算长子、三子，
   * 若不算占位会被压成长子、次子，与本生父行传「次子某某出继」冲突（同一房两个次子）。
   * 占位只用于「本生父房」的重算；嗣父房按树上实际子女重算，不受影响。 */
  recalcRanksByParent(parentId) {
    if (!parentId) return
    try {
      const children = fetchChildren(parentId)
      /* 出继/出养到此父名下的子女：bf_id 指向本父，但谱面父亲是嗣父/养父（不在本房树上）。
       * 取本生父房排行 bf_rank 作占位号；无 bf_rank 或无法解析则不占（安全降级）。 */
      const occupied = { M: new Set(), F: new Set() }
      const inHouseIds = new Set(children.map(c => c.child_id))
      const outStmt = db.prepare('SELECT id, bf_rank, gender FROM persons WHERE bf_id = ?')
      outStmt.bind([parentId])
      const outRows = []
      while (outStmt.step()) outRows.push(outStmt.getAsObject())
      outStmt.free()
      outRows.forEach(o => {
        if (inHouseIds.has(o.id)) return  // 已在本房树上（含异常双挂），按在房处理，不重复占号
        if (resolveFatherId(o.id) === parentId) return  // 谱面仍在本房，不重复占
        const n = parseRank(o.bf_rank)
        if (n == null) return
        const g = o.gender === 'F' ? 'F' : 'M'
        if (!occupied[g].has(n)) occupied[g].add(n)
      })

      /* 依次分配：遇到被出继者占的序号就跳过，其余按树序递增 */
      let maleRank = 0, femaleRank = 0
      children.forEach(c => {
        const isF = c.gender === 'F'
        let r = (isF ? femaleRank : maleRank) + 1
        const used = isF ? occupied.F : occupied.M
        while (used.has(r)) r++
        writeRank(c.child_id, rankLabel(r, isF ? 'F' : 'M'))
        if (isF) femaleRank = r
        else maleRank = r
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
  
  /* 在世口径：优先 life_status 三态；空值兜底按逝世日期推断（兼容未回填的库） */
  lifeExpr() {
    return `COALESCE(NULLIF(TRIM(COALESCE(life_status, '')), ''),
                     CASE WHEN death_date IS NOT NULL AND TRIM(death_date) != '' THEN '已故' ELSE '' END)`
  },

  getStats() {
    const one = (sql) => {
      const r = db.exec(sql)
      return r.length && r[0].values.length ? +r[0].values[0][0] || 0 : 0
    }
    const le = this.lifeExpr()
    const totalPersons = one('SELECT COUNT(*) FROM persons')
    const maleCount = one("SELECT COUNT(*) FROM persons WHERE gender = 'M'")
    const femaleCount = one("SELECT COUNT(*) FROM persons WHERE gender = 'F'")
    const maxGeneration = one('SELECT MAX(generation) FROM persons')
    const marriageCount = one('SELECT COUNT(*) FROM marriages')
    const livingCount = one(`SELECT COUNT(*) FROM persons WHERE ${le} = '在世'`)
    const deceasedCount = one(`SELECT COUNT(*) FROM persons WHERE ${le} = '已故'`)
    const unknownCount = one(`SELECT COUNT(*) FROM persons WHERE ${le} = ''`)
    const livingMaleCount = one(`SELECT COUNT(*) FROM persons WHERE gender = 'M' AND ${le} = '在世'`)
    const livingFemaleCount = one(`SELECT COUNT(*) FROM persons WHERE gender = 'F' AND ${le} = '在世'`)

    return {
      totalPersons,
      maleCount,
      femaleCount,
      maxGeneration,
      marriageCount,
      livingCount,
      deceasedCount,
      unknownCount,
      livingMaleCount,
      livingFemaleCount
    }
  },

  /* 逐代统计：mode=all 全部 / first 前N代 / recent 近N代 / range 自定义起止 */
  getGenerationStats({ mode = 'all', count = 10, startGen = 1, endGen = null } = {}) {
    if (!db) return []
    const le = this.lifeExpr()
    const maxGen = db.exec('SELECT MAX(generation) FROM persons')[0]?.values[0][0] || 0
    let lo = 1
    let hi = maxGen
    if (mode === 'first') { lo = 1; hi = Math.max(1, +count || 10) }
    else if (mode === 'recent') { lo = Math.max(1, maxGen - (Math.max(1, +count || 10) - 1)); hi = maxGen }
    else if (mode === 'range') {
      lo = Math.max(1, Math.floor(+startGen || 1))
      hi = endGen == null || endGen === '' ? maxGen : Math.max(lo, Math.floor(+endGen))
    }
    const r = db.exec(`
      SELECT generation,
             COUNT(*) total,
             SUM(CASE WHEN gender = 'M' THEN 1 ELSE 0 END) male,
             SUM(CASE WHEN gender = 'F' THEN 1 ELSE 0 END) female,
             SUM(CASE WHEN ${le} = '在世' THEN 1 ELSE 0 END) living
      FROM persons
      WHERE generation IS NOT NULL AND generation >= ${lo} AND generation <= ${hi}
      GROUP BY generation ORDER BY generation
    `)
    const data = []
    if (r.length) {
      r[0].values.forEach(row => {
        data.push({ generation: row[0], total: +row[1], male: +row[2], female: +row[3], living: +row[4] })
      })
    }
    return data
  },

  getRecentGenerations(limit = 10) {
    return this.getGenerationStats({ mode: 'recent', count: limit })
      .map(d => ({ generation: d.generation, count: d.total }))
  },

  /* 字辈分布（按人数降序） */
  getZibeiDistribution() {
    if (!db) return []
    const r = db.exec(`
      SELECT TRIM(zibei) name, COUNT(*) count
      FROM persons WHERE zibei IS NOT NULL AND TRIM(zibei) != ''
      GROUP BY TRIM(zibei) ORDER BY count DESC, name
    `)
    const out = []
    if (r.length) r[0].values.forEach(row => out.push({ name: row[0], count: +row[1] }))
    return out
  },

  /* 婚姻统计：婚姻数、涉及人数、婚次分布 */
  getMarriageStats() {
    if (!db) return { marriageCount: 0, personCount: 0, orderDistribution: [] }
    const one = (sql) => {
      const r = db.exec(sql)
      return r.length && r[0].values.length ? +r[0].values[0][0] || 0 : 0
    }
    const marriageCount = one('SELECT COUNT(*) FROM marriages')
    const personCount = one(`SELECT COUNT(*) FROM (
      SELECT husband_id pid FROM marriages UNION SELECT wife_id pid FROM marriages)`)
    const r = db.exec(`SELECT COALESCE(marriage_order, 1) ord, COUNT(*) c
      FROM marriages GROUP BY COALESCE(marriage_order, 1) ORDER BY ord`)
    const orderDistribution = []
    if (r.length) r[0].values.forEach(row => orderDistribution.push({ order: +row[0], count: +row[1] }))
    return { marriageCount, personCount, orderDistribution }
  },

  /* 照片覆盖率：photo_path 有值即算有照片 */
  getPhotoCoverage() {
    if (!db) return { withPhoto: 0, total: 0, percent: 0 }
    const total = this.getStats().totalPersons
    const r = db.exec("SELECT COUNT(*) FROM persons WHERE photo_path IS NOT NULL AND TRIM(photo_path) != ''")
    const withPhoto = r.length && r[0].values.length ? +r[0].values[0][0] || 0 : 0
    return { withPhoto, total, percent: total ? Math.round(withPhoto / total * 100) : 0 }
  },

  /* 字段填充率：每项 {key,label,filled,total,percent} */
  getDataCompleteness() {
    if (!db) return []
    const total = this.getStats().totalPersons
    const fields = [
      ['birth_date', '出生日期'], ['death_date', '逝世日期'], ['age_at_death', '享年'],
      ['tomb_address', '墓地地址'], ['zibei', '字辈'], ['zi', '字'], ['hao', '号'],
      ['occupation', '职业'], ['official_title', '官职'], ['education', '学历'],
      ['achievements', '成就'], ['bio', '事迹'], ['photo_path', '照片']
    ]
    return fields.map(([key, label]) => {
      const r = db.exec(`SELECT COUNT(*) FROM persons WHERE "${key}" IS NOT NULL AND TRIM(CAST("${key}" AS TEXT)) != ''`)
      const filled = r.length && r[0].values.length ? +r[0].values[0][0] || 0 : 0
      return { key, label, filled, total, percent: total ? Math.round(filled / total * 100) : 0 }
    }).sort((a, b) => a.percent - b.percent)
  },

  /* 某代人员明细（下钻用） */
  getPersonsByGeneration(gen) {
    if (!db) return []
    const stmt = db.prepare(`SELECT id, name, hui, gender, generation, birth_date, death_date, life_status
      FROM persons WHERE generation = ? ORDER BY name`)
    stmt.bind([+gen])
    const out = []
    while (stmt.step()) out.push(stmt.getAsObject())
    stmt.free()
    return out
  },

  /* 某字段待补录人员清单 */
  getMissingFieldPersons(field) {
    if (!db) return []
    const allowed = ['birth_date', 'death_date', 'age_at_death', 'tomb_address', 'zibei', 'zi', 'hao',
      'occupation', 'official_title', 'education', 'achievements', 'bio', 'photo_path']
    if (!allowed.includes(field)) return []
    const stmt = db.prepare(`SELECT id, name, gender, generation FROM persons
      WHERE "${field}" IS NULL OR TRIM(CAST("${field}" AS TEXT)) = ''
      ORDER BY generation, name`)
    const out = []
    while (stmt.step()) out.push(stmt.getAsObject())
    stmt.free()
    return out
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
      bf_rank: person.bf_rank,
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
  },

  // ========== 谱首文页管理 ==========

  // 获取全部谱首文页（按 sort_order 排序）
  getFrontMatters() {
    this.ensureTableColumns()
    const stmt = db.prepare('SELECT * FROM front_matters ORDER BY sort_order, rowid')
    const list = []
    while (stmt.step()) {
      list.push(stmt.getAsObject())
    }
    stmt.free()
    return list
  },

  // 新增/更新一条谱首文页（带 id 为更新，无 id 为新增）
  saveFrontMatter(row) {
    this.ensureTableColumns()
    const now = new Date().toISOString()
    if (row.id) {
      db.run(
        `UPDATE front_matters
         SET kind = ?, title = ?, author = ?, text = ?, sort_order = ?, images = ?, updated_at = ?
         WHERE id = ?`,
        [row.kind, row.title || null, row.author || null, row.text || null,
         row.sort_order || 0, row.images || null, now, row.id]
      )
      return row.id
    }
    const id = uuidv4()
    const order = row.sort_order != null
      ? row.sort_order
      : ((db.exec('SELECT MAX(sort_order) AS m FROM front_matters')[0]?.values[0][0] || 0) + 1)
    db.run(
      `INSERT INTO front_matters (id, kind, title, author, text, sort_order, images, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, row.kind, row.title || null, row.author || null, row.text || null,
       order, row.images || null, now, now]
    )
    return id
  },

  // 删除一条谱首文页
  deleteFrontMatter(id) {
    this.ensureTableColumns()
    db.run('DELETE FROM front_matters WHERE id = ?', [id])
  },

  // 按传入 id 顺序重排（ids 为 front_matters.id 的有序数组）
  reorderFrontMatter(ids) {
    this.ensureTableColumns()
    const stmt = db.prepare('UPDATE front_matters SET sort_order = ?, updated_at = ? WHERE id = ?')
    const now = new Date().toISOString()
    ids.forEach((id, i) => stmt.run([i, now, id]))
    stmt.free()
  },

  // ========== 族谱信息（书名与卷次 + 封面作者，单例） ==========

  // 获取族谱信息（无行时返回空字段对象）
  getBookInfo() {
    this.ensureTableColumns()
    const blank = { id: 1, pu: '', spinePu: '', juan: '', fang: '', tang: '', year: '', coverAuthor: '' }
    const stmt = db.prepare('SELECT * FROM book_info WHERE id = 1')
    let row = null
    if (stmt.step()) row = stmt.getAsObject()
    stmt.free()
    if (!row) return blank
    return {
      id: 1,
      pu: row.pu || '',
      spinePu: row.spine_pu || '',
      juan: row.juan || '',
      fang: row.fang || '',
      tang: row.tang || '',
      year: row.year || '',
      coverAuthor: row.cover_author || ''
    }
  },

  // 保存族谱信息（整行覆盖，单例 id=1）
  saveBookInfo(info) {
    this.ensureTableColumns()
    db.run(
      `INSERT INTO book_info (id, pu, spine_pu, juan, fang, tang, year, cover_author)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         pu = excluded.pu, spine_pu = excluded.spine_pu, juan = excluded.juan,
         fang = excluded.fang, tang = excluded.tang, year = excluded.year,
         cover_author = excluded.cover_author`,
      [info.pu || null, info.spinePu || null, info.juan || null, info.fang || null,
       info.tang || null, info.year || null, info.coverAuthor || null]
    )
  }
}

export default GenealogyDB