import { reactive } from 'vue'

/* ================================================================
 * 站点配置层：环境变量（基础设施层）+ 设置表格（运营配置层）
 *   - 环境变量：运行时注入 window.__APP_ENV__ 优先，其次构建期 import.meta.env.VITE_*
 *     SITE_MODE = public | private
 *     API_BASE / DB_ONLINE_URL / CONFIG_URL —— 地址只存在于此，不落代码、不落设置表格
 *   - 设置表格：CONFIG_URL 指向的 JSON，逐键兜底（缺失/类型错乱跳过，不白屏）
 *   - 支持三种载荷形态（自动识别）：
 *     1) 嵌套对象  { "copy": {...}, "assets": {...}, "pay": {...} }（本地 JSON / 自建端点）
 *     2) 扁平点键  { "copy.siteName": "…", "assets.bg": "…" }
 *     3) 维格云记录 { data: { records: [ { fields: { 键, 值 } } ] } }——键值对行（键列=copy.siteName 等），
 *        或宽表（列名直接用点键）；也兼容顶层 { records: [...] }
 *   - 公版零配置：无 CONFIG_URL / DB_ONLINE_URL 时全默认文案、SITE_MODE=public
 * ================================================================ */

const ENV_KEYS = ['SITE_MODE', 'API_BASE', 'DB_ONLINE_URL', 'CONFIG_URL']

function readEnv(key) {
  const runtime = typeof window !== 'undefined' ? window.__APP_ENV__ : null
  if (runtime && typeof runtime[key] === 'string' && runtime[key]) return runtime[key].trim()
  const buildTime = import.meta.env?.['VITE_' + key]
  return typeof buildTime === 'string' ? buildTime.trim() : ''
}

const rawEnv = {}
ENV_KEYS.forEach(k => { rawEnv[k] = readEnv(k) })

export const env = {
  siteMode: rawEnv.SITE_MODE === 'private' ? 'private' : 'public',
  apiBase: rawEnv.API_BASE,
  dbOnlineUrl: rawEnv.DB_ONLINE_URL,
  configUrl: rawEnv.CONFIG_URL
}

export const isPublic = () => env.siteMode === 'public'
export const isPrivate = () => env.siteMode === 'private'

/* ============ 设置表格默认值（仅网站自身设置；族谱信息由用户在引擎面板自填） ============ */
const DEFAULTS = {
  copy: {
    siteName: '饶氏族谱',
    subtitle: '',
    slogan: '以宁静禅意之心，追溯家族渊源，记录世代传承，让每一份记忆都有归处'
  },
  assets: {
    bg: '/images/zupuBJ-1.gif',
    logo: ''
  },
  yuanyuan: {
    bg: '/images/jiazuyuanyan.webp',
    text: '我族源自华夏大地，历经数百年风雨沧桑，枝繁叶茂，子孙绵延。从先祖筚路蓝缕、开基立业，到如今家族兴旺、人才辈出，每一代人都以自己的方式续写着家族的辉煌篇章。\n家族历来重视教育传承，崇尚"耕读传家"之训。历代先贤或以学问立身，或以德行传世，留下了宝贵的精神财富。族谱记载的不仅是血脉的延续，更是文化的传承与精神的接力。\n如今，我们重修族谱、整理家史，旨在让后人知晓来处，铭记根本。无论身在何方，血脉相连的亲情与文化认同，始终是家族成员心中最温暖的归属。'
  },
  photos: [
    { title: '祖宅老院 · 1950s', url: 'https://images.unsplash.com/photo-1516961642265-531546e84af2?w=400&h=300&fit=crop' },
    { title: '家族合影 · 1962', url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=300&fit=crop' },
    { title: '族谱古籍 · 清代', url: 'https://images.unsplash.com/photo-1505664194779-8beaceb93744?w=400&h=300&fit=crop' },
    { title: '故里山水 · 家乡风貌', url: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=400&h=300&fit=crop' },
    { title: '宗祠建筑 · 传承之地', url: 'https://images.unsplash.com/photo-1518998053901-5348d3961a04?w=400&h=300&fit=crop' }
  ],
  seo: {
    description: '',
    keywords: ''
  },
  pay: {
    hint: '',
    price: ''
  }
}

export const siteConfig = reactive(blankDefaults())

function blankDefaults() {
  return {
    copy: { ...DEFAULTS.copy },
    assets: { ...DEFAULTS.assets },
    yuanyuan: { ...DEFAULTS.yuanyuan },
    photos: DEFAULTS.photos.map(p => ({ ...p })),
    seo: { ...DEFAULTS.seo },
    pay: { ...DEFAULTS.pay }
  }
}

const KV_KEYS = new Set(['键', '值', 'key', 'value', 'Key', 'Value', '字段', '说明', '备注'])

/* 家庭影像多行文本 → [{title,url}]；每行 "标题","链接" */
function parsePhotos(value) {
  const out = []
  String(value || '').split(/\r?\n/).forEach(line => {
    const t = line.trim()
    if (!t) return
    let m = t.match(/^"([^"]*)"\s*,\s*"([^"]*)"$/)
    if (!m) {
      const i = t.indexOf(',')
      if (i <= 0) return
      m = [null, t.slice(0, i), t.slice(i + 1)]
    }
    const title = String(m[1] || '').trim().replace(/^"|"$/g, '')
    const url = String(m[2] || '').trim().replace(/^"|"$/g, '')
    if (url) out.push({ title, url })
  })
  return out
}

/* 载荷 → 扁平点键表 */
export function parseConfigPayload(payload) {
  const flat = {}
  const collect = (obj, prefix) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return
    Object.keys(obj).forEach(k => {
      const v = obj[k]
      const full = prefix ? prefix + '.' + k : k
      if (v && typeof v === 'object' && !Array.isArray(v)) collect(v, full)
      else if (typeof v === 'string') flat[full] = v.trim()
    })
  }

  let records = null
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    if (Array.isArray(payload?.data?.records)) records = payload.data.records
    else if (Array.isArray(payload?.records)) records = payload.records
  }

  if (records) {
    records.forEach(r => {
      const f = r.fields || r
      if (!f || typeof f !== 'object') return
      const kv = f['键'] ?? f['key'] ?? f['Key'] ?? f['字段']
      const vv = f['值'] ?? f['value'] ?? f['Value']
      if (typeof kv === 'string' && kv.trim()) {
        flat[kv.trim()] = typeof vv === 'string' ? vv.trim() : String(vv ?? '')
        return
      }
      Object.keys(f).forEach(k => {
        if (KV_KEYS.has(k)) return
        const v = f[k]
        if (typeof v === 'string' && v.trim() && k.includes('.')) flat[k.trim()] = v.trim()
      })
    })
  } else {
    collect(payload)
  }
  return flat
}

/* 扁平点键 → 站点配置（逐键兜底：未知键/非字符串/空值一律跳过） */
export function applyConfigPayload(payload) {
  const flat = parseConfigPayload(payload)
  Object.keys(flat).forEach(k => {
    if (k === 'photos') {
      const list = parsePhotos(flat[k])
      if (list.length) siteConfig.photos = list
      return
    }
    const m = k.match(/^(copy|assets|pay|yuanyuan|seo)\.([A-Za-z0-9_]+)$/)
    if (!m) return
    const [, section, key] = m
    if (section in siteConfig && key in siteConfig[section] && typeof flat[k] === 'string' && flat[k]) {
      siteConfig[section][key] = flat[k]
    }
  })
  return siteConfig
}

/* SEO meta 写入（description/keywords；空值不覆盖 index.html 静态默认） */
export function applySeo() {
  ;['description', 'keywords'].forEach(name => {
    const content = siteConfig.seo[name]
    if (!content) return
    let el = document.head.querySelector(`meta[name="${name}"]`)
    if (!el) {
      el = document.createElement('meta')
      el.setAttribute('name', name)
      document.head.appendChild(el)
    }
    el.setAttribute('content', content)
  })
}

let loadPromise = null
export function loadSiteConfig() {
  if (loadPromise) return loadPromise
  loadPromise = (async () => {
    if (!env.configUrl) return siteConfig   // 公版零配置：直接默认文案
    try {
      const res = await fetch(env.configUrl, { cache: 'no-cache' })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      applyConfigPayload(await res.json())
    } catch (e) {
      console.warn('[siteConfig] 设置表格拉取失败，使用默认文案：', e?.message || e)
    }
    return siteConfig
  })()
  return loadPromise
}

export default { env, siteConfig, loadSiteConfig, applyConfigPayload, applySeo, isPublic, isPrivate }
