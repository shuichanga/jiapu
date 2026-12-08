/* ================================================================
 * 排版引擎适配层：jiapu 三表 → 引擎 { people, order }
 * 契约对齐 ZPPaiBan（embed/bridge.js setData + validate.js 校验规则）：
 *   - zi 由 fu（father_id）单一真相源反推，长幼序取 parent_child.sort_order（回退出生日期/排行/姓名）
 *   - label：男丁「父名+长/次子」（兄弟中论排行，回退长幼序）、女儿「长女/次女/三女」（女儿中论排行）、
 *     无父男丁「始祖」、配偶「配/继配」（marriage_type 继配优先，回退 marriage_order）
 *   - 出继/兼祧：fu=嗣父（father_id），bf=本生父（bf_id），jt=兼祧对象（jt_id），自动生成注记
 *   - 殇：persons.shang 早殇标记 → note 括注「殇」+ 传文（bioText）清空
 *   - 命名：persons.name = 谱名（谱面大字/父名引用），persons.hui = 名讳（仅行传「公讳」用）
 *   - 行传 bioText（乙·时序顺叙）：男丁「公讳hui，字zi，号hao。」起首（hui 缺则省略公讳段），
 *     女眷借父讳定位/用谱名；少时←学历、及长←职业/官职、生平←成就/评价/事迹；生卒葬并入末尾。
 *     空字段连同连接词整段跳过，换行归一为「。」以适配竖排
 *   - ORDER：DFS 根序（根按世代升序）+ 配偶随夫
 *   - 参数：includeDaughters 女儿开关；genRange/startGen·endGen 世代范围
 * ================================================================ */

import { ordCN, parseRank } from './rank'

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
      if (wifeTypeOf.get(p.id) === '继配') return "继配"
      return list.indexOf(p.id) > 0 ? "继配" : "配"
    }
    return "始祖"
  }

  /* 行传注记：出继（过继给嗣父）/兼祧 自动生成 + 招赘/入赘赘婿注记 + 既有称谓字段 */
  const noteOf = p => {
    const parts = []
    if (uxorilocalHusband.has(p.id)) {
      const w = byId.get(uxorilocalHusband.get(p.id))
      parts.push(`${w ? w.name : ""}赘婿`)
    }
    if (p.bf_id) {
      const fu = fuIdOf(p) ? byId.get(fuIdOf(p)) : null
      parts.push(`出继${fu ? fu.name : ""}为嗣`)
    }
    if (p.jt_id) {
      const t = byId.get(p.jt_id)
      parts.push(`兼祧${t ? t.name : ""}祀`)
    }
    if (p.parent_relationship) parts.push(p.parent_relationship)
    if (p.family_relationship) parts.push(p.family_relationship)
    /* 谱例：早殇者不撰齿录传文，名下仅括注「殇」 */
    if (p.shang) parts.push("殇")
    return parts.join("，")
  }

  /* 履历简介 → 行传（乙·时序顺叙）：
   *   起首：男丁「公讳{hui}，字{zi}，号{hao}。」；女眷借父讳定位「某公讳某之女」，无父用「某氏」。
   *   正文：少时←学历，及长←职业/官职，生平←成就/评价/事迹；空字段连同连接词整段跳过。
   *   末段：生X，卒Y，葬Z。 生卒葬并入主谱面行传（引擎详情笺另有一份，此处有意重复）。
   * 引擎行传 = bioText 纯文本（bridge.js esc 转义），\n 会被折叠，故换行归一为断句、已有句号不重复。
   * 殇者不撰传文。 */
  const norm = val => String(val == null ? "" : val).trim().replace(/\s*\n\s*/g, "。").replace(/[ \t]+/g, " ")
  const endSentence = s => /[。；;.!?]$/.test(s) ? s : `${s}。`

  /* 女眷起首：借本生父/父的谱名+名讳定位（引擎示例「程公讳秀峰之女」）；
   * 父不可考则用本人谱名（多为「X氏」）；hui 只用于男丁「公讳」，女眷不套。 */
  const femaleHeadOf = p => {
    const dadId = fuIdOf(p)
    const dad = dadId ? byId.get(dadId) : null
    if (dad) {
      const dadName = String(dad.name || "")
      const dadHui = String(dad.hui || "")
      /* 谱名与名讳同根（如「文渊公」/「文渊」）时只留谱名，避免「文渊公讳文渊之女」重叠 */
      const sameRoot = dadHui && dadName.replace(/公$/, "") === dadHui
      return `${dadName}${dadHui && !sameRoot ? `讳${dadHui}` : ""}之女`
    }
    return String(p.name || "")
  }

  const bioTextOf = p => {
    if (p.shang) return ""
    const clauses = []

    /* ① 起首句 */
    const headParts = []
    if (p.gender === 'F') {
      const h = norm(femaleHeadOf(p))
      if (h) headParts.push(h)
    } else {
      const hui = norm(p.hui)
      if (hui) headParts.push(`公讳${hui}`)
    }
    const zi = norm(p.zi)
    const hao = norm(p.hao)
    if (zi) headParts.push(`字${zi}`)
    if (hao) headParts.push(`号${hao}`)
    if (headParts.length) clauses.push(endSentence(headParts.join("，")))

    /* ② 履历正文：时序词 + 原话，空字段连同连接词整段跳过 */
    const edu = norm(p.education)
    const occ = norm(p.occupation)
    const off = norm(p.official_title)
    const ach = norm(p.achievements)
    const eva = norm(p.evaluation)
    const bio = norm(p.bio)
    if (edu) clauses.push(endSentence(`少时${edu}`))
    const career = [occ, off].filter(Boolean)
    if (career.length) clauses.push(endSentence(`及长${career.join("，")}`))
    const later = [ach, eva, bio].filter(Boolean)
    if (later.length) clauses.push(endSentence(`生平${later.join("，")}`))

    /* ③ 生卒葬并入（各字段独立跳过） */
    const born = norm(p.birth_date)
    const died = norm(p.death_date)
    const burial = norm(p.burial_place)
    const life = []
    if (born) life.push(`生${born}`)
    if (died) life.push(`卒${died}`)
    if (burial) life.push(`葬${burial}`)
    if (life.length) clauses.push(endSentence(life.join("，")))

    return clauses.join("")
  }

  /* 全量人物（引擎字段） */
  const raw = new Map()
  persons.forEach(p => {
    raw.set(p.id, {
      name: String(p.name || ""),
      label: labelOf(p),
      gen: genOf(p),
      z: String(p.zi || ""),               // persons.zi = 字
      born: String(p.birth_date || ""),
      died: String(p.death_date || ""),
      burial: String(p.burial_place || ""),
      note: noteOf(p),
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
      born: s.born,
      died: s.died,
      burial: s.burial,
      note: s.note,
      fu: keepRef(s.fu),
      mu: keepRef(s.mu),
      bf: keepRef(s.bf),
      jt: keepRef(s.jt),
      pei: s.pei.filter(keepRef),
      zi: [],
      bioText: bioTextOf(byId.get(id))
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

export default { buildEngineData, engineDataFromDb }
