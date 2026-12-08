/* ================================================================
 * 排行工具（纯函数，无副作用）
 * 供 engineAdapter（引擎 label/note）与 db（sort_order ↔ persons.排行 双向同步）共用，
 * 避免两份解析/生成实现漂移。
 *
 * 口径：谱例男丁在兄弟中论伯仲、女儿单独论长幼（分性别各自编号）。
 * 排行文本：长子/次子/三子…、长女/次女/三女…；兼容「大/小」「1/3」「一/三/十一/二十三」。
 * ================================================================ */

const CN = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"]

/* 中文数字 1~99（超出退阿拉伯数字） */
export function cnNum(n) {
  n = Math.floor(+n || 0)
  if (n <= 0 || n > 99) return String(n)
  if (n <= 10) return CN[n]
  const t = Math.floor(n / 10), r = n % 10
  return (t > 1 ? CN[t] : "") + "十" + (r ? CN[r] : "")
}

/* 长幼序 → 长/次/三…（0 基，同引擎 import.js impOrd） */
export function ordCN(i) {
  return i === 0 ? "长" : i === 1 ? "次" : cnNum(i + 1)
}

/* 排行文本 → 1 基序号；解析失败返回 null（如「继子」「abc」） */
export function parseRank(text) {
  if (text == null) return null
  const t = String(text).trim()
  if (!t) return null
  const digit = t.match(/(\d+)/)
  if (digit) return +digit[1] > 0 ? +digit[1] : null
  const s = t.replace(/[子女]$/, "").trim()
  if (s === "长" || s === "大") return 1
  if (s === "次" || s === "小") return 2
  if (s === "十") return 10
  let m = s.match(/^十([一二三四五六七八九])$/)
  if (m) return 10 + CN.indexOf(m[1])
  m = s.match(/^([一二三四五六七八九])十([一二三四五六七八九])?$/)
  if (m) return CN.indexOf(m[1]) * 10 + (m[2] ? CN.indexOf(m[2]) : 0)
  m = s.match(/^([一二三四五六七八九])$/)
  if (m) return CN.indexOf(m[1])
  return null
}

/* 1 基序号 + 性别 → 排行文本（长子/次子/长女/三女…） */
export function rankLabel(n, gender) {
  const i = Math.max(1, Math.floor(+n || 1)) - 1
  return ordCN(i) + (gender === "F" ? "女" : "子")
}

export default { cnNum, ordCN, parseRank, rankLabel }
