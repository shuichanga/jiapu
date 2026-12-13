/* ================================================================
 * 行传拼接（乙·时序顺叙）—— 打印（engineAdapter）与表单实时预览（PersonEditor）共用同一份实现，
 * 避免两处逻辑漂移。纯函数：不访问全局库，父亲对象由调用方传入。
 *
 *   起首：男丁「公讳hui，字zi，号hao。」（hui 缺则省略公讳段）；
 *         女眷借父谱名/名讳定位「某公讳某之女」，父不可考用本人谱名。
 *   正文：优先取 bio（履历简介文本域，编写人自由组织措辞，换行归一为句号）；
 *         bio 为空才回退旧字段：少时←学历，及长←职业/官职，生平←成就/评价/事迹。
 *   末段：生X，卒Y，葬于Z。 生卒葬并入末尾。
 *   殇者不撰传文。
 *
 * 引擎行传 = bioText 纯文本（bridge.js esc 转义），\n 会被折叠，故换行归一为断句、已有句号不重复。
 * ================================================================ */

const norm = val => String(val == null ? "" : val).trim().replace(/\s*\n\s*/g, "。").replace(/[ \t]+/g, " ")
const endSentence = s => /[。；;.!?]$/.test(s) ? s : `${s}。`

/* 女眷起首：借父谱名+名讳定位（引擎示例「程公讳秀峰之女」）；
 * 外来配偶（父不可考）不写起首——谱面大字已是本人谱名，再写会重复；行传直接入生子/无出。
 * hui 只用于男丁「公讳」，女眷不套。谱名与名讳同根（「文渊公」/「文渊」）时只留谱名去重。 */
function femaleHead(p, father) {
  if (!father) return ""
  const dadName = String(father.name || "")
  const dadHui = String(father.hui || "")
  const sameRoot = dadHui && dadName.replace(/公$/, "") === dadHui
  return `${dadName}${dadHui && !sameRoot ? `讳${dadHui}` : ""}之女`
}

/* 提亲句：单配偶「配X氏。」；多配偶按序「元配X，继配Y，侧室Z。」
 * wives：[{ title: '配'|'元配'|'继配'|'侧室'…, name: 谱名 }]，按婚姻次序，title 由 engineAdapter
 * 的 labelOf 补齐（单配偶「配」、多配偶首位「元配」、其余按 marriage_type）。 */
function marriageClause(wives) {
  if (!Array.isArray(wives) || !wives.length) return ""
  const parts = wives
    .map(w => `${norm(w.title)}${norm(w.name)}`)
    .filter(Boolean)
  return parts.length ? endSentence(parts.join("，")) : ""
}

/* ================================================================
 * 关系类型归一化（第 4 条：两字段合并为单一「关系类型」）
 * 新枚举：出继为嗣 / 出养 / 兼祧 / 继子女；空表示无特殊关系。
 * 旧库 family_relationship（入继/出继/出养/入赘…）与 parent_relationship
 * （嗣子/祧子/养子…）在此统一映射，保证旧谱打开后表单与打印都能正确识别。
 * 入赘/出赘属婚姻，映射为空（婚配类型里另有「招赘/入赘」）。
 * ================================================================ */
const NEW_REL_TYPES = ['出继为嗣', '出养', '兼祧', '继子女']

const REL_TYPE_MAP = {
  '出继': '出继为嗣', '出嗣': '出继为嗣', '入继': '出继为嗣', '入嗣': '出继为嗣',
  '出养': '出养', '入养': '出养',
  '出祧': '兼祧', '入祧': '兼祧',
  '嗣子': '出继为嗣', '嗣女': '出继为嗣',
  '祧子': '兼祧',
  '养子': '出养', '养女': '出养',
  '继子': '继子女', '继女': '继子女'
}

export function normalizeRelationshipType(p) {
  if (!p) return ''
  const raw = String(p.family_relationship || '').trim()
  if (NEW_REL_TYPES.includes(raw)) return raw
  if (REL_TYPE_MAP[raw]) return REL_TYPE_MAP[raw]
  const parent = String(p.parent_relationship || '').trim()
  if (REL_TYPE_MAP[parent]) return REL_TYPE_MAP[parent]
  return ''
}

/* 关系类型 + 性别 → 只读称谓（父辈视角），由系统推导，避免人工填出矛盾组合 */
export function deriveRelationshipLabel(relType, gender) {
  const male = gender !== 'F'
  switch (relType) {
    case '出继为嗣': return male ? '嗣子' : '嗣女'
    case '出养': return male ? '养子' : '养女'
    case '兼祧': return '祧子'
    case '继子女': return male ? '继子' : '继女'
    default: return ''
  }
}

/**
 * 拼接行传全文
 * @param {object} p 人员记录（谱名 name / 名讳 hui / 字 zi / 号 hao / 学历 / 职业 / 官职 / 成就 / 评价 / 事迹 / 生卒葬 / 殇）
 * @param {object|null} father 已解析的父亲记录（谱名 name / 名讳 hui），女眷起首借父讳定位用；男丁忽略
 * @returns {string} 行传全文（空则无传文）
 */
export function buildBioText(p, father = null) {
  if (!p || p.shang) return ""
  const clauses = []

  /* ① 起首句 */
  const headParts = []
  if (p.gender === 'F') {
    const h = norm(femaleHead(p, father))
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

  /* ② 履历正文：编写人以 bio 一段文本自由撰写（换行归一为句号），编写人自己组织措辞；
   * bio 为空时才回退旧字段（学历/职业/官职/成就/评价）按少时/及长/生平拼接，兼容存量库。 */
  const bio = String(p.bio == null ? "" : p.bio)
    .split("\n").map(s => s.replace(/[ \t]+/g, " ").trim()).filter(Boolean)
    .map(endSentence).join("")
  if (bio) {
    clauses.push(endSentence(bio))
  } else {
    const edu = norm(p.education)
    const occ = norm(p.occupation)
    const off = norm(p.official_title)
    const ach = norm(p.achievements)
    const eva = norm(p.evaluation)
    if (edu) clauses.push(endSentence(`少时${edu}`))
    const career = [occ, off].filter(Boolean)
    if (career.length) clauses.push(endSentence(`及长${career.join("，")}`))
    const later = [ach, eva].filter(Boolean)
    if (later.length) clauses.push(endSentence(`生平${later.join("，")}`))
  }

  /* ③ 生卒葬并入（各字段独立跳过）
   * 葬地：表单实际填的是 tomb_address（墓地地址），旧库另有 burial_place 列；
   * 优先 tomb_address，缺则回退 burial_place 兼容存量数据。 */
  const born = norm(p.birth_date)
  const died = norm(p.death_date)
  const burial = norm(p.tomb_address || p.burial_place)
  const life = []
  if (born) life.push(`生${born}`)
  if (died) life.push(`卒${died}`)
  if (burial) life.push(`葬于${burial}`)
  if (life.length) clauses.push(endSentence(life.join("，")))

  return clauses.join("")
}

/**
 * 打印用叙事段：起首 + 履历 + 生卒葬 + 提亲句（男丁），不含生子/传子/无出等关系段。
 * 关系段交由排版引擎按 fu/mu/pei 关系生成，子名带朱色页码引用（autoBio 模式）。
 * @param {object} p 人员记录
 * @param {object|null} father 父亲对象（女眷起首借父讳）
 * @param {Array<{title:string,name:string}>} wives 配偶列表 [{称谓, 谱名}]，按婚姻次序；无则不拼提亲句
 * @returns {string} 叙事段
 */
export function buildBioNarrative(p, father = null, wives = []) {
  const narrative = buildBioText(p, father)
  if (!narrative || !p || p.gender === 'F') return narrative
  const qin = marriageClause(wives)
  return qin ? narrative + qin : narrative
}

export default { buildBioText, buildBioNarrative }
