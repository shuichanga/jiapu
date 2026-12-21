import { reactive, ref } from 'vue'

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
 *   - 公版零配置：SITE_MODE=public 时不请求设置表格（即使 CONFIG_URL 误配也不发、不告警），
 *     全默认文案；私版（private）才按 CONFIG_URL 拉取并逐键覆盖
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
    siteName: '天下族谱',
    subtitle: '',
    slogan: '从寻根问祖到修谱成书，一套工具记录完整的家族记忆——让血脉有据可查，让文化代代相传',
    contactEmail: 'rao@shuichanga.cn',
    blogUrl: 'https://blog.shuichanga.cn/',
    blogLabel: "Rao's Blog",
    about: '致力于家族文化的传承与发扬，通过数字化手段记录家族历史\n凝聚宗亲力量，让家族精神世代相传',
    /* 页脚：堂号匾额、两方朱印文字（+ / , / ，分隔，取前两方）与家训，均可由设置表格覆盖 */
    footerHall: '天下族谱',
    footerSeals: '族谱+传承',
    footerMotto: '木本水源 · 世代相承'
  },
  assets: {
    bg: '/images/zupuBJ-1.gif'
  },
  yuanyuan: {
    bg: '/images/jiazuyuanyan.webp',
    /* 公版默认展示摘要；私版表格可写 yuanyuan.text / yuanyuan.more 覆盖 */
    text: '姓氏，是刻在每个人身上的文化印记。它源于远古的图腾与封邑，历经数千年迁徙演变，成为连接同宗共祖之人的纽带。\n一个姓氏的延续，不只依靠血脉，更依赖代代相传的家训、字辈与共同记忆。读懂姓氏，便是读懂自己的来处。',
    more: '中华姓氏文化源远流长，姓氏与郡望、堂号、祠堂、族谱共同构成了完整的宗族文化体系。\n同一个姓氏，可能因迁徙而分居各地，却仍以同一字辈、同一堂号相认。这种跨越地域的认同，正是族谱最珍贵的价值。\n过去，修谱是族中大事，需延请饱学之士历时数载；如今，数字化工具让每一位族人都可参与记录——脉脉络清晰可查，行传有据可循，谱书可一键排版付印。\n我们所做的，是把这套延续千年的传承方式带到当下：从录入一位先祖，到生成一部完整谱书，每一步都有章可循。让分散在各地的族人重聚于同一部族谱，让年轻一代也能读懂自己的姓氏与家族。'
  },
  photos: [
    { title: '祖宅老院 · 1950s', url: 'https://images.unsplash.com/photo-1516961642265-531546e84af2?w=400&h=300&fit=crop' },
    { title: '家族合影 · 1962', url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=300&fit=crop' },
    { title: '族谱古籍 · 清代', url: 'https://images.unsplash.com/photo-1505664194779-8beaceb93744?w=400&h=300&fit=crop' },
    { title: '故里山水 · 家乡风貌', url: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=400&h=300&fit=crop' },
    { title: '宗祠建筑 · 传承之地', url: 'https://images.unsplash.com/photo-1518998053901-5348d3961a04?w=400&h=300&fit=crop' }
  ],
  /* 首页区块：公版=以下默认内容（无设置表格时）；私版=设置表格按 home.* 逐项覆盖
   * sections 为区块顺序与显隐开关，逗号分隔；未列出的区块不渲染 */
  home: {
    sections: 'origin,zibei,hall,values,features,gallery',
    origin: {
      title: '姓氏源流',
      subtitle: '源远流长，世代相传',
      text: '',            // 留空回退 yuanyuan.text（摘要）
      more: '',            // 留空回退 yuanyuan.more（点击「了解更多」后展开）
      moreLinkText: '',    // 展开区末尾的可点击链接文字（留空则链接区不显示）
      moreLinkUrl: '',     // 展开区链接地址（留空则链接区不显示，如 /rao-yuanliu.html）
      image: '',           // 留空回退 yuanyuan.bg
      quote: '',           // 留空回退默认引文
      quoteBy: '',
      linkText: '了解更多'
    },
    zibei: {
      title: '字辈派语',
      subtitle: '一行字辈，串联起同宗同源的世代',
      intro: '字辈又称派语、班行，是宗族为同一世代族人共用的排行字。它嵌于名中，让人一望便知辈分高低、亲疏远近——即便散居各地，凭一句字辈即可相认。以下为通用示例，实际内容以各家族谱为准。',
      text: '文 德 承 家 学\n仁 厚 启 后 昆\n忠 信 传 世 远\n诗 书 继 世 长',
      items: ''
    },
    hall: {
      title: '郡望堂号',
      subtitle: '一个堂号，就是一段迁徙与奋斗史',
      intro: '郡望标明家族的发祥地，堂号承载先祖的德行与期望，二者共同构成族人寻根认祖的坐标。',
      items: '郡望|姓氏在某地繁衍成望族，该地便成为郡望，是追溯源流的重要坐标\n堂号|祠堂名号，多取自先祖德行、发祥地或吉语，供同宗相认\n堂联|镌于祠堂的楹联，常浓缩家族源流与家训，是家族精神的凝练'
    },
    values: {
      title: '族训家规',
      subtitle: '传家之本，在于德行',
      intro: '家训家规是一个家族对后代最朴素的期许，也是代代相传的行为准则。',
      items: '孝悌|敬长慈幼，和睦宗族，是为立身之本\n耕读|勤勉治生，诗书传家，是为发展之基\n忠信|待人以诚，处事以信，是为处世之则\n勤俭|崇俭戒奢，勤勉自立，是为传家之道'
    },
    notables: {
      title: '先贤风采',
      subtitle: '款款先贤，皆为後世榜样',
      intro: '',
      items: ''
    },
    timeline: {
      title: '家族大事记',
      subtitle: '岁月流转，脉络可循',
      intro: '',
      items: ''
    },
    features: {
      title: '核心功能',
      subtitle: '从寻根到成书，让家族记忆真正落地',
      enabled: 'true',
      items: ''            // 留空用内置四个产品能力（族谱树/吊线图/沉眠地图/排版打印）
    },
    gallery: {
      title: '家族影像',
      subtitle: '光影定格岁月，影像珍藏记忆'
    },
    actions: {
      title: '探索族谱',
      subtitle: '走进数字化的家族记忆',
      items: ''            // 留空用内置四个快捷入口
    },
    stats: {
      title: '数据速览',
      subtitle: '',
      enabled: 'true',
      items: ''
    }
  },
  seo: {
    description: '',
    keywords: ''
  },
  pay: {
    hint: ''
  }
}

export const siteConfig = reactive(blankDefaults())

function blankDefaults() {
  return {
    copy: { ...DEFAULTS.copy },
    assets: { ...DEFAULTS.assets },
    yuanyuan: { ...DEFAULTS.yuanyuan },
    home: Object.fromEntries(Object.entries(DEFAULTS.home).map(([k, v]) => [k, typeof v === 'object' ? { ...v } : v])),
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

/* 多行列表文本 → [{title,desc,url,icon}]；行格式「标题|说明|链接|图标」
 * 图标可填内置名（grid/reading/user/search/book/campus/place/star/flag）
 * 单元格内换行 = 新卡片；卡片内想换行写字面 \n（反斜杠+n），此处转为真实换行符。 */
export function parseRows(value) {
  const nl = s => String(s || '').replace(/\\n/g, '\n')
  return String(value || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(line => {
    const p = line.split('|').map(s => s.trim())
    return { title: nl(p[0]), desc: nl(p[1]), url: p[2] || '', icon: p[3] || '' }
  }).filter(r => r.title)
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
    const m = k.match(/^(copy|assets|pay|yuanyuan|seo|home)\.([A-Za-z0-9_]+)$/)
    if (m) {
      const [, section, key] = m
      if (section in siteConfig && key in siteConfig[section] && typeof flat[k] === 'string' && flat[k]) {
        siteConfig[section][key] = flat[k]
      }
      return
    }
    /* home.<区块>.<字段>：首页区块逐项覆盖（区块须已存在于默认结构，未知键静默跳过） */
    const hm = k.match(/^home\.([A-Za-z0-9_]+)\.([A-Za-z0-9_]+)$/)
    if (hm) {
      const [, group, key] = hm
      if (group in siteConfig.home && key in siteConfig.home[group] && typeof flat[k] === 'string' && flat[k]) {
        siteConfig.home[group][key] = flat[k]
      }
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

/* 网站 favicon 地址（响应式）：公版 /favicon.ico；私版 /favicon-private.ico。
 * 私版图标文件缺失时回退默认。此地址同时写入 <link rel=icon> 并供导航条 LOGO 等处复用，
 * 保证浏览器标签图标与站内 LOGO 始终一致。 */
export const siteFavicon = ref(env.siteMode === 'private' ? '/favicon-private.ico' : '/favicon.ico')

export function initFavicon() {
  const apply = (href) => {
    siteFavicon.value = href
    if (typeof document === 'undefined') return
    let link = document.querySelector('link[rel~="icon"]')
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.type = 'image/x-icon'
    link.href = href
  }
  apply(siteFavicon.value)
  if (env.siteMode === 'private') {
    /* 私版图标没放文件时回退默认，避免 404 破图 */
    const probe = new Image()
    probe.onload = () => apply('/favicon-private.ico')
    probe.onerror = () => apply('/favicon.ico')
    probe.src = '/favicon-private.ico'
  }
}

let loadPromise = null
export function loadSiteConfig() {
  if (loadPromise) return loadPromise
  loadPromise = (async () => {
    /* 公版零配置：不请求设置表格，即使 CONFIG_URL 被误配也不发请求、不打告警。
     * 消除公版 /vika-config 500 与「设置表格拉取失败」控制台噪音；私版行为不变。 */
    if (isPublic() || !env.configUrl) return siteConfig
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

export default { env, siteConfig, loadSiteConfig, applyConfigPayload, applySeo, siteFavicon, initFavicon, parseRows, isPublic, isPrivate }
