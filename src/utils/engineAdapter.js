/* ================================================================
 * 排版引擎适配层：jiapu 三表 → 引擎 { people, order }
 * 契约对齐 ZPPaiBan（embed/bridge.js setData + validate.js 校验规则）：
 *   - zi 由 fu（father_id）单一真相源反推，长幼序取 parent_child.sort_order（回退出生日期/排行/姓名）
 *   - label：男丁「父名+长/次子」（兄弟中论排行，回退长幼序）、女儿「长女/次女/三女」（女儿中论排行）、
 *     无父男丁「始祖」、配偶「配/继配」（marriage_type 继配优先，回退 marriage_order）
 *   - 出继/出养/兼祧：fu=嗣父或养父（father_id），bf=本生父（bf_id），bf_rank=本生父房排行（按原谱填），jt=兼祧对象（jt_id），自动生成注记
 *   - 殇：persons.shang 早殇标记 → note 括注「殇」+ 传文（bioText）清空
 *   - 命名：persons.name = 谱名（谱面大字/父名引用），persons.hui = 名讳（仅行传「公讳」用）
 *   - 行传 bioText（乙·时序顺叙）：男丁「公讳hui，字zi，号hao。」起首（hui 缺则省略公讳段），
 *     女眷借父讳定位/用谱名；履历正文优先取 bio（履历简介文本域，编写人自由组织措辞，换行归一为「。」），
 *     bio 为空才回退旧字段（少时←学历、及长←职业/官职、生平←成就/评价）；生卒葬并入末尾（葬于×）。
 *     空字段连同连接词整段跳过；起首句、生卒葬仍由独立字段生成
 *   - ORDER：DFS 根序（根按世代升序）+ 配偶随夫
 *   - 参数：includeDaughters 女儿开关；genRange/startGen·endGen 世代范围
 * ================================================================ */

import { ordCN, parseRank } from './rank'
import { buildBioText, buildBioNarrative, normalizeRelationshipType, deriveRelationshipLabel } from './bioText'

/* 配偶判定（同引擎 data.js isSpouse） */
function isSpouseLabel(label) {
  return typeof label === "string" &&
    (label === "配" || label.endsWith("配") || ["侧室", "副室", "妾"].includes(label))
}

/* ============ 主流程（纯函数，便于测试） ============ */

export function buildEngineData({ persons = [], marriages = [], parentChild = [] }, options = {}) {
  const {
    includeDaughters = true,
    genRange = null,
    startGen = null,
    endGen = null
  } = options

  const byId = new Map(persons.map(p => [p.id, p]))

  /* 兜底链路：老数据 father_id/mother_id 常缺失（写入路径只维护了 parent_child），
   * 此时从 parent_child 推导父/母：
   *   - 父：relation_type='father'，或无明确标记时父方性别为 M 的记录
   *   - 母：relation_type='mother'，或父方性别为 F 的记录
   *   - 同一子挂了两个男性父（出继双轨）：有 bf_id 时取非本生父者为嗣父 */
  const pcByChild = new Map()
  parentChild.forEach(pc => {
    if (!pc.child_id || !pc.parent_id) return
    if (!pcByChild.has(pc.child_id)) pcByChild.set(pc.child_id, [])
    pcByChild.get(pc.child_id).push(pc)
  })
  const derivedFu = p => {
    const rows = pcByChild.get(p.id) || []
    const fathers = rows.filter(r => {
      const parent = byId.get(r.parent_id)
      if (!parent) return false
      if (r.relation_type === 'mother') return false
      return r.relation_type === 'father' || parent.gender === 'M'
    })
    if (!fathers.length) return null
    if (fathers.length > 1 && p.bf_id) {
      const adoptive = fathers.find(r => r.parent_id !== p.bf_id)
      if (adoptive) return adoptive.parent_id
    }
    return fathers[0].parent_id
  }
  const derivedMu = p => {
    const rows = pcByChild.get(p.id) || []
    const m = rows.find(r => {
      const parent = byId.get(r.parent_id)
      if (!parent) return false
      if (r.relation_type === 'father') return false
      return r.relation_type === 'mother' || parent.gender === 'F'
    })
    return m ? m.parent_id : null
  }
  /* 解析后的父/母：persons 字段优先（悬空回退），缺失走 parent_child 兜底 */
  const fuIdOf = p => (p.father_id && byId.has(p.father_id)) ? p.father_id : derivedFu(p)
  const muIdOf = p => (p.mother_id && byId.has(p.mother_id)) ? p.mother_id : derivedMu(p)

  /* 婚姻：husband→wives（按 marriage_order），wife→husband */
  const wivesOf = new Map()
  const husbandOf = new Map()
  ;[...marriages]
    .sort((a, b) => (+a.marriage_order || 1) - (+b.marriage_order || 1))
    .forEach(m => {
      if (!m.husband_id || !m.wife_id) return
      if (!wivesOf.has(m.husband_id)) wivesOf.set(m.husband_id, [])
      const list = wivesOf.get(m.husband_id)
      if (!list.includes(m.wife_id)) list.push(m.wife_id)
      if (!husbandOf.has(m.wife_id)) husbandOf.set(m.wife_id, m.husband_id)
    })

  /* 婚配类型（marriages.marriage_type）：继配 → 配偶 label；招赘/入赘 → 夫注记「X家赘婿」 */
  const wifeTypeOf = new Map()
  const uxorilocalHusband = new Map()
  marriages.forEach(m => {
    if (!m.husband_id || !m.wife_id) return
    if (m.marriage_type) wifeTypeOf.set(m.wife_id, m.marriage_type)
    if (m.marriage_type === '招赘' || m.marriage_type === '入赘') {
      uxorilocalHusband.set(m.husband_id, m.wife_id)
    }
  })

  /* 子女长幼序：parent_child.sort_order（同父内），回退出生日期/排行/姓名 */
  const sortKeyOf = new Map()
  parentChild.forEach(pc => {
    const k = pc.parent_id + ">" + pc.child_id
    const v = pc.sort_order == null ? Number.MAX_SAFE_INTEGER : +pc.sort_order
    if (!sortKeyOf.has(k) || v < sortKeyOf.get(k)) sortKeyOf.set(k, v)
  })
  const rankText = p => parseRank(p.排行)
  const childSortOf = fatherId => (a, b) => {
    const ka = sortKeyOf.get(fatherId + ">" + a.id) ?? Number.MAX_SAFE_INTEGER
    const kb = sortKeyOf.get(fatherId + ">" + b.id) ?? Number.MAX_SAFE_INTEGER
    if (ka !== kb) return ka - kb
    const ba = String(a.birth_date || ""), bb = String(b.birth_date || "")
    if (ba !== bb) return ba < bb ? -1 : ba > bb ? 1 : 0
    const ra = rankText(a), rb = rankText(b)
    if (ra != null && rb != null && ra !== rb) return ra - rb
    return String(a.name).localeCompare(String(b.name), "zh-Hans-CN")
  }

  /* 全量 zi（fu 单一真相源；出继者挂在嗣父名下；fu 允许 parent_child 兜底推导） */
  const fullZi = new Map()
  persons.forEach(p => {
    const dadId = fuIdOf(p)
    if (!dadId || !byId.has(dadId)) return
    if (!fullZi.has(dadId)) fullZi.set(dadId, [])
    fullZi.get(dadId).push(p)
  })
  fullZi.forEach((list, fatherId) => list.sort(childSortOf(fatherId)))

  /* 世代：直接映射，缺省回退按父链推 */
  const genMemo = new Map()
  const genOf = p => {
    if (genMemo.has(p.id)) return genMemo.get(p.id)
    genMemo.set(p.id, 1)   // 环防
    const g = +p.generation
    let result = 1
    if (Number.isFinite(g) && g > 0) result = g
    else {
      const dadId = fuIdOf(p)
      const dad = dadId ? byId.get(dadId) : null
      result = dad ? genOf(dad) + 1 : 1
    }
    genMemo.set(p.id, result)
    return result
  }

  /* 在父名下的排行（1 基）：优先 排行 字段，回退长幼序。
   * 传统谱例：男丁排行只在兄弟中论（伯仲），女儿单独论长幼 */
  const rankInFather = (p, daughtersOnly = false) => {
    const r = rankText(p)
    if (r) return r
    const dadId = fuIdOf(p)
    const sibs = dadId && byId.has(dadId) ? (fullZi.get(dadId) || []) : []
    const pool = daughtersOnly ? sibs.filter(x => x.gender === 'F') : sibs.filter(x => x.gender === 'M')
    const idx = pool.findIndex(x => x.id === p.id)
    return idx >= 0 ? idx + 1 : null
  }

  /* label 推导（在全量数据上计算，保证过滤后名分稳定） */
  const labelOf = p => {
    const dad = fuIdOf(p) ? byId.get(fuIdOf(p)) : null
    if (dad) {
      if (p.gender === 'F') {
        const r = rankInFather(p, true)
        return ordCN((r || 1) - 1) + "女"
      }
      const r = rankInFather(p)
      return dad.name + ordCN((r || 1) - 1) + "子"
    }
    if (husbandOf.has(p.id)) {
      const hus = husbandOf.get(p.id)
      const list = wivesOf.get(hus) || []
      const type = wifeTypeOf.get(p.id)
      /* 单配偶「配」；多配偶：首位「元配」，其余按 marriage_type（继配/侧室…），无则「继配」。
       * 与引擎样例 data.js（配程氏 / 元配王氏·继配李氏·侧室张氏）体例一致。 */
      if (list.length <= 1) return "配"
      if (list.indexOf(p.id) === 0) return type && type !== '配' ? type : "元配"
      return type && type !== '配' ? type : "继配"
    }
    return "始祖"
  }

  /* 出继/出养注记文案：出养按关系类型区分，不误写成「为嗣」；旧库无类型但有 bf_id 时按出继兜底。
   * 嗣父/养父缺失时不留空「出养于」，退为无主名的简注。 */
  const outNoteText = (p, fosterName) => {
    if (normalizeRelationshipType(p) === '出养') return fosterName ? `出养于${fosterName}` : '出养'
    return fosterName ? `出继${fosterName}为嗣` : '出继为嗣'
  }

  /* 行传注记：出继/出养（过继给嗣父、出养于养父）/兼祧 自动生成 + 招赘/入赘赘婿注记 + 既有称谓字段 */
  const noteOf = p => {
    const parts = []
    if (uxorilocalHusband.has(p.id)) {
      const w = byId.get(uxorilocalHusband.get(p.id))
      parts.push(`${w ? w.name : ""}赘婿`)
    }
    if (p.bf_id) {
      const fu = fuIdOf(p) ? byId.get(fuIdOf(p)) : null
      parts.push(outNoteText(p, fu ? fu.name : ""))
    }
    if (p.jt_id) {
      const t = byId.get(p.jt_id)
      parts.push(`兼祧${t ? t.name : ""}祀`)
    }
    /* 第 4 条：关系类型合并后，称谓（parent_relationship）由关系类型+性别推导，
     * 与上方出继/出养结构化注记语义重复，不再单独输出；仅当没有 bf_id 结构化注记时，
     * 才用归一化后的关系类型兜底（兼容只填了旧「出继/入继」而未填本生父的存量谱）。
     * 兼祧已在上方 jt_id 分支输出，此处跳过避免重复。 */
    if (!p.bf_id && !p.jt_id) {
      const rel = normalizeRelationshipType(p)
      /* 继子女用「继子/继女」谱称，不写「继子女」这种分类标签 */
      if (rel && rel !== '兼祧') parts.push(rel === '继子女' ? (deriveRelationshipLabel(rel, p.gender) || rel) : rel)
    }
    /* 谱例：早殇者不撰齿录传文，名下仅括注「殇」 */
    if (p.shang) parts.push("殇")
    return parts.join("，")
  }

  /* 行传叙事段（打印用）：共享 ./bioText 的 buildBioNarrative——起首+履历+生卒葬+提亲句，
   * 不含关系段（生子/传子由引擎按 fu/mu/pei 生成，子名带朱色页码引用）。
   * 女眷起首借父讳定位，需用 fuIdOf 的兜底解析（father_id 缺失时从 parent_child 推导）。
   * 提亲句取本夫配偶列表，称谓用 labelOf 推导（单配「配」、多配「元配/继配/侧室」）。 */
  const narrativeOf = p => {
    const dadId = fuIdOf(p)
    const dad = dadId ? byId.get(dadId) : null
    const wives = (wivesOf.get(p.id) || [])
      .map(id => byId.get(id))
      .filter(Boolean)
      .map(w => ({ title: labelOf(w), name: String(w.name || "") }))
    return buildBioNarrative(p, dad, wives)
  }

  /* 第 5 条：本生父行传补出继/出养注记。
   * 出继/出养者画在嗣父或养父房（fu），其本人的 note 已有对应注记；
   * 但本生父房看不到这个人。传统谱法本生父行传须交代「某子出继某公为嗣 / 出养于某公」，
   * 故在此按 bf_id 反查，把出继/出养子以纯文本补进本生父的行传叙事段（不新增人员、不影响树）。
   *
   * 排行口径：persons.排行 由当前谱面父亲（嗣父/养父）重算，出生日期也常不详，二者都不能推本生父房排行。
   * 以编谱人按原谱填写的 persons.bf_rank 为唯一依据；未填则只写「子某某」，不猜排行。 */
  const adoptedOut = new Map()  // 本生父 id → ["子某某出继某某为嗣" / "子某某出养于某某"]
  persons.forEach(p => {
    if (!p.bf_id || !p.name) return
    const foster = fuIdOf(p) ? byId.get(fuIdOf(p)) : null
    const r = parseRank(p.bf_rank)
    const who = r != null ? `${ordCN(r - 1)}子${p.name}` : `子${p.name}`
    const text = `${who}${outNoteText(p, foster ? foster.name : "")}`
    if (!adoptedOut.has(p.bf_id)) adoptedOut.set(p.bf_id, [])
    adoptedOut.get(p.bf_id).push(text)
  })
  const adoptionOutNote = fatherId => {
    const list = adoptedOut.get(fatherId)
    return list && list.length ? `${list.join("，")}。` : ""
  }

  /* 全量人物（引擎字段） */
  const raw = new Map()
  persons.forEach(p => {
    raw.set(p.id, {
      name: String(p.name || ""),
      label: labelOf(p),
      gen: genOf(p),
      z: String(p.zi || ""),               // persons.zi = 字
      hui: String(p.hui || ""),            // persons.hui = 名讳（引擎关系段公讳用）
      born: String(p.birth_date || ""),
      died: String(p.death_date || ""),
      burial: String(p.burial_place || ""),
      note: noteOf(p),
      heir: String(p.heir_note || ""),     // 后裔注：替代引擎默认「无嗣」（后裔不详/迁外失考…），空则照旧
      fu: fuIdOf(p),
      mu: muIdOf(p),
      bf: p.bf_id || null,
      jt: p.jt_id || null,
      pei: (wivesOf.get(p.id) || []).slice(),
      gender: p.gender,
      shang: !!p.shang
    })
  })

  /* 保留集：女儿开关（有父之女不入谱，纯配偶不受开关影响） + 世代范围 */
  const kept = new Set(persons.map(p => p.id))
  if (!includeDaughters) {
    persons.forEach(p => {
      if (p.gender === 'F' && p.father_id && byId.has(p.father_id)) kept.delete(p.id)
    })
  }
  let range = null
  if (Array.isArray(genRange) && genRange.length === 2) range = genRange
  else if (startGen != null) range = [startGen, endGen != null ? endGen : Infinity]
  if (range) {
    const [g1, g2] = range
    persons.forEach(p => {
      const g = raw.get(p.id).gen
      if (g < g1 || g > g2) kept.delete(p.id)
    })
  }

  /* 组装输出：引用清洗（指向被裁剪者置空）、zi 重建 */
  const people = {}
  const keepRef = ref => (ref && kept.has(ref)) ? ref : null
  kept.forEach(id => {
    const s = raw.get(id)
    people[id] = {
      name: s.name,
      label: s.label,
      gen: s.gen,
      z: s.z,
      hui: s.hui,
      gender: s.gender,
      shang: s.shang,
      born: s.born,
      died: s.died,
      burial: s.burial,
      note: s.note,
      heir: s.heir,
      fu: keepRef(s.fu),
      mu: keepRef(s.mu),
      bf: keepRef(s.bf),
      jt: keepRef(s.jt),
      pei: s.pei.filter(keepRef),
      zi: [],
      bioText: narrativeOf(byId.get(id)) + adoptionOutNote(id)
    }
  })
  kept.forEach(id => {
    const list = (fullZi.get(id) || []).filter(c => kept.has(c.id))
    people[id].zi = list.map(c => c.id)
  })

  /* ORDER：世次分层（同引擎 data.js 手写样例「世次为序，配偶随夫」）。
   * 家支内先序 = 男性 DFS 先序；每层内：男性按先序、各自配偶紧随；
   * 女儿插在本世父亲全部儿子之后（排行定先后），跨分支不产生世代回退。 */
  const malePre = []
  const preSeen = new Set()
  const preVisit = id => {
    if (preSeen.has(id) || !people[id]) return
    preSeen.add(id)
    malePre.push(id)
    people[id].zi.forEach(c => {
      if (people[c] && byId.get(c)?.gender === 'M') preVisit(c)
    })
  }
  const maleRoots = Object.keys(people)
    .filter(id => !people[id].fu && byId.get(id)?.gender === 'M')
    .sort((a, b) =>
      people[a].gen - people[b].gen ||
      String(people[a].name).localeCompare(String(people[b].name), "zh-Hans-CN"))
  maleRoots.forEach(preVisit)
  const preIndexOf = new Map(malePre.map((id, i) => [id, i]))

  /* 女儿排名：排行字段优先，回退同父女儿长幼序 */
  const daughterRank = id => {
    const p = byId.get(id)
    const r = p ? parseRank(p.排行) : null
    if (r) return r
    const dad = people[id].fu
    const sibs = dad ? (fullZi.get(dad) || []).filter(c => kept.has(c.id) && c.gender === 'F') : []
    const idx = sibs.findIndex(c => c.id === id)
    return idx >= 0 ? idx + 1 : 1
  }

  const order = []
  const emitted = new Set()
  const emit = id => {
    if (emitted.has(id) || !people[id]) return
    emitted.add(id)
    order.push(id)
  }
  const emitWithWives = id => {
    emit(id)
    people[id].pei.forEach(emit)
  }

  const gens = [...new Set(Object.keys(people).map(id => people[id].gen))].sort((a, b) => a - b)
  gens.forEach(g => {
    /* 本世男性（家支先序） */
    const items = malePre
      .filter(id => people[id].gen === g)
      .map(id => ({ id, key: preIndexOf.get(id) }))
    /* 本世女儿：紧跟父亲全部儿子之后（key = 父先序 + 父本世儿子最大先序偏移 + 排名微差） */
    Object.keys(people).forEach(id => {
      const p = people[id]
      if (p.gen !== g || isSpouseLabel(p.label)) return
      if (byId.get(id)?.gender !== 'F') return
      const dad = p.fu
      if (!dad || !people[dad]) return
      const sonPre = (fullZi.get(dad) || [])
        .filter(c => kept.has(c.id) && c.gender === 'M' && people[c.id] && people[c.id].gen === g)
        .map(c => preIndexOf.get(c.id))
        .filter(v => v != null)
      const base = sonPre.length ? Math.max(...sonPre) : (preIndexOf.get(dad) ?? -1)
      items.push({ id, key: base + 0.1 + (daughterRank(id) - 1) * 0.001 })
    })
    /* 无父非配偶女性（罕见）置于层首 */
    Object.keys(people).forEach(id => {
      const p = people[id]
      if (p.gen === g && !p.fu && !isSpouseLabel(p.label) && byId.get(id)?.gender !== 'M') {
        items.push({ id, key: -Infinity })
      }
    })
    items.sort((a, b) => a.key - b.key)
    items.forEach(it => emitWithWives(it.id))
  })
  /* 兜底：剩余（如配偶无锚点）追加，validateData 要求全员在序 */
  Object.keys(people).forEach(id => emit(id))

  return {
    people,
    order,
    autoBio: true,   // 叙事段由网站拼，关系段（生子/传子/无出/无嗣 + 朱色索引）由引擎按 fu/mu/pei 生成；heir 后裔注可替代「无嗣」
    info: {
      total: persons.length,
      kept: kept.size,
      men: order.filter(id => !isSpouseLabel(people[id].label) && (byId.get(id)?.gender === 'M')).length,
      daughtersIncluded: !!includeDaughters,
      genRange: range ? [range[0], range[1] === Infinity ? null : range[1]] : null
    }
  }
}

/* 从 sql.js 数据库实例读取三表并构建（GenealogyDB.getDb() 的返回值可直接传入） */
export function engineDataFromDb(db, options = {}) {
  const dump = sql => {
    const stmt = db.prepare(sql)
    const rows = []
    while (stmt.step()) rows.push(stmt.getAsObject())
    stmt.free()
    return rows
  }
  return buildEngineData({
    persons: dump("SELECT * FROM persons"),
    marriages: dump("SELECT * FROM marriages"),
    parentChild: dump("SELECT * FROM parent_child")
  }, options)
}

/* ================================================================
 * 谱首文页适配：front_matters + book_info → 引擎 setSettings 补丁
 * 引擎 settings 白名单口径（settings.js）：
 *   - book.{pu,spinePu,juan,fang,tang,year}  书名与卷次（6 字段）
 *   - cover.author                           封面作者（只推这一个键，不动封面排版样式）
 *   - prefaces[]       { k, title, author, text }，k ∈ FM_KINDS（xu/fanli/enrong/xiangzan/jiaxun/mutu）
 *   - postfaces[]      { title, author, text }，无 k
 * 深合并：只推非空字段——留空则保留引擎内存/引擎面板手输值；prefaces/postfaces 整份替换。
 * 字符串统一截 200 字对齐引擎 sanitizeSettings。
 * ================================================================ */
const FM_KINDS_SET = new Set(['xu', 'fanli', 'enrong', 'xiangzan', 'jiaxun', 'mutu'])

export function settingsFromDb(db) {
  const patch = {}

  /* --- 文页：front_matters（整份替换，空即空） --- */
  try {
    const stmt = db.prepare('SELECT * FROM front_matters ORDER BY sort_order, rowid')
    const prefaces = []
    const postfaces = []
    while (stmt.step()) {
      const r = stmt.getAsObject()
      const kind = String(r.kind || '')
      const item = {
        title: String(r.title || '').slice(0, 120),
        author: String(r.author || '').slice(0, 120),
        text: String(r.text || '').slice(0, 100000)
      }
      if (kind === 'postface') postfaces.push(item)
      else if (FM_KINDS_SET.has(kind)) {
        /* 像赞：附 imgKey（文页 id，短字符串）供独立图片通道按页取图；图片本体不进 settings/localStorage */
        if (kind === 'xiangzan' && r.id) prefaces.push({ k: kind, ...item, imgKey: String(r.id) })
        else prefaces.push({ k: kind, ...item })
      }
      /* tang 已迁出到 book_info，此处忽略残留旧行 */
    }
    stmt.free()
    patch.prefaces = prefaces
    patch.postfaces = postfaces
  } catch (e) {
    /* 旧库无 front_matters 表时不带文页键，保留引擎原值 */
  }

  /* --- 族谱信息：book_info（只推非空字段） --- */
  try {
    const stmt = db.prepare('SELECT * FROM book_info WHERE id = 1')
    let info = null
    if (stmt.step()) info = stmt.getAsObject()
    stmt.free()
    if (info) {
      const book = {}
      const map = [
        ['pu', info.pu], ['spinePu', info.spine_pu], ['juan', info.juan],
        ['fang', info.fang], ['tang', info.tang], ['year', info.year]
      ]
      for (const [key, val] of map) {
        if (typeof val === 'string' && val.trim()) book[key] = val.slice(0, 200)
      }
      if (Object.keys(book).length) patch.book = book
      if (typeof info.cover_author === 'string' && info.cover_author.trim()) {
        patch.cover = { author: info.cover_author.slice(0, 200) }
      }
    }
  } catch (e) {
    /* 旧库无 book_info 表时不带 book/cover 键，保留引擎原值 */
  }

  return patch
}

/* ================================================================
 * 像赞配图适配：front_matters.images（相对路径） → 引擎 setImages 补丁
 * 引擎图片走独立内存通道，不进 settings/localStorage（防 5MB 溢出）。
 * 返回 { [imgKey]: dataURL }，imgKey 与 settingsFromDb 里像赞项的 imgKey（文页 id）一致。
 * readImage(path) 由调用方注入（GenealogyDB.getPhoto，异步，文件系统优先/库内嵌回退）。
 * ================================================================ */
export async function imagesFromDb(db, readImage) {
  const images = {}
  if (!db || typeof readImage !== 'function') return { images }
  let rows = []
  try {
    const stmt = db.prepare("SELECT id, kind, images FROM front_matters WHERE kind = 'xiangzan' AND images IS NOT NULL AND TRIM(images) != '' ORDER BY sort_order, rowid")
    while (stmt.step()) rows.push(stmt.getAsObject())
    stmt.free()
  } catch (e) {
    return { images }
  }
  for (const r of rows) {
    let paths = []
    try {
      const v = JSON.parse(String(r.images || '[]'))
      paths = Array.isArray(v) ? v.filter(x => typeof x === 'string' && x) : [String(r.images)]
    } catch (e) { paths = [String(r.images)] }
    const urls = []
    for (const p of paths) {
      try {
        const dataUrl = await readImage(p)
        if (dataUrl) urls.push(String(dataUrl))
      } catch (e) { /* 单张读不到跳过 */ }
    }
    if (urls.length) images[String(r.id)] = urls
  }
  return { images }
}

export default { buildEngineData, engineDataFromDb, settingsFromDb, imagesFromDb }
