import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'
import { existsSync, readFileSync, statSync } from 'fs'

/* 本机排版引擎 dist 目录（不入 git）：可用环境变量 ENGINE_LOCAL_DIR 覆盖，
 * 默认指向同级私有仓库 ZPPaiBan/dist；开发/预览时以 /genealogy/* 路径提供 */
const engineDist = resolve(__dirname, process.env.ENGINE_LOCAL_DIR || '../ZPPaiBan/dist')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
}

function buildServeEngineDist() {
  return function serveEngineDist(req, res, next) {
    const url = decodeURIComponent((req.url || '/').split('?')[0])
    const file = resolve(engineDist, '.' + (url === '/' ? '/index.html' : url))
    if (!file.startsWith(resolve(engineDist)) || !existsSync(file) || !statSync(file).isFile()) {
      res.statusCode = 404
      res.end('engine file not found: ' + url)
      return
    }
    res.setHeader('Content-Type', MIME[file.slice(file.lastIndexOf('.'))] || 'application/octet-stream')
    res.end(readFileSync(file))
  }
}

/* 维格云设置表格：API 不允许浏览器跨域直连，由本服务端按官方 API（Bearer + fieldKey=id）转发。
 * VIKA_* 变量仅存在于服务端环境变量，token 不进前端产物。
 * 两种取值模式（二选一）：
 *   键值对行：VIKA_KEY_FIELD / VIKA_VALUE_FIELD = 键列/值列的字段 ID
 *   宽表：VIKA_FIELD_MAP = "配置键=字段ID,..."（逗号分隔） */
function buildServeVikaConfig(v) {
  const token = v.VIKA_API_TOKEN || ''
  const dst = v.VIKA_DATASHEET_ID || ''
  const viewId = v.VIKA_VIEW_ID || ''
  const keyFld = v.VIKA_KEY_FIELD || ''
  const valFld = v.VIKA_VALUE_FIELD || ''
  const fieldMap = {}
  String(v.VIKA_FIELD_MAP || '').split(',').forEach(pair => {
    const i = pair.indexOf('=')
    if (i > 0) fieldMap[pair.slice(0, i).trim()] = pair.slice(i + 1).trim()
  })

  return function serveVikaConfig(req, res, next) {
    if (!token || !dst || (!(keyFld && valFld) && !Object.keys(fieldMap).length)) {
      res.statusCode = 500
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ error: '维格云配置不完整：需要 VIKA_API_TOKEN / VIKA_DATASHEET_ID，以及（VIKA_KEY_FIELD+VIKA_VALUE_FIELD 或 VIKA_FIELD_MAP）' }))
      return
    }
    let url = `https://api.vika.cn/fusion/v1/datasheets/${dst}/records?fieldKey=id&maxRecords=1000`
    if (viewId) url += `&viewId=${encodeURIComponent(viewId)}`
    fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
      .then(async r => {
        const body = await r.json().catch(() => ({}))
        if (!r.ok || body?.code !== 200) {
          res.statusCode = r.status === 200 ? 502 : r.status
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: `维格云返回 ${r.status}：${body?.message || ''}` }))
          return
        }
        const records = body?.data?.records || []
        const flat = {}
        records.forEach(rec => {
          const f = rec.fields || {}
          if (keyFld && valFld) {
            const k = f[keyFld]
            if (typeof k === 'string' && k.trim()) flat[k.trim()] = String(f[valFld] ?? '')
          } else {
            Object.keys(fieldMap).forEach(key => {
              const v = f[fieldMap[key]]
              if (v != null) flat[key] = String(v)
            })
          }
        })
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify(flat))
      })
      .catch(e => {
        res.statusCode = 502
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify({ error: String(e?.message || e) }))
      })
  }
}

export default defineConfig(({ mode }) => {
  /* 显式加载全部环境变量（含无 VITE_ 前缀的服务端专用变量） */
  const envAll = loadEnv(mode, __dirname, '')

  return {
    plugins: [
      vue(),
      {
        /* 社交分享卡片图（og:image）：爬虫不执行 JS，须构建期写死。
         * 公私版分别构建（VITE_SITE_MODE 区分），因此按 SITE_MODE 注入各自的绝对 URL：
         * 私版 rao → beijing.jpg，公版 zupu → beijing-2.jpg（300x300 jpg，微信卡片缩略图兼容更好）。
         * 绝对地址确保微信/搜索引擎能抓取；相对路径部分平台解析不稳定。 */
        name: 'og-image-by-site-mode',
        transformIndexHtml(html) {
          const isPrivate = String(envAll.VITE_SITE_MODE || '').trim() === 'private'
          const image = isPrivate
            ? 'https://rao.shuichanga.cn/images/beijing.jpg'
            : 'https://zupu.shuichanga.cn/images/beijing-2.jpg'
          return html.replace(
            /(<meta\s+name="description"[^>]*>)/,
            `$1\n    <meta property="og:image" content="${image}" />`
          )
        }
      },
      {
        name: 'local-engine-dist',
        configureServer(server) {
          server.middlewares.use('/genealogy', buildServeEngineDist())
          server.middlewares.use('/vika-config', buildServeVikaConfig(envAll))
        },
        configurePreviewServer(server) {
          server.middlewares.use('/genealogy', buildServeEngineDist())
          server.middlewares.use('/vika-config', buildServeVikaConfig(envAll))
        }
      }
    ],
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src')
      }
    },
    server: {
      port: 3000
    }
  }
})
