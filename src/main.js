import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'
import App from './App.vue'
import router from './router'
import './assets/main.css'
import { env } from './utils/siteConfig'

/* favicon：公版默认 /favicon.ico；私版（SITE_MODE=private）用 /favicon-private.ico。
 * 用 JS 动态切换而非 index.html 里写 %VITE_SITE_MODE% 静态替换，是为了同时兼容
 * 构建期 VITE_SITE_MODE 与运行时 window.__APP_ENV__.SITE_MODE 两种注入方式。 */
function applyFavicon(href) {
  let link = document.querySelector('link[rel~="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  link.type = 'image/x-icon'
  link.href = href
}

if (env.siteMode === 'private') {
  /* 私版图标没放文件时回退默认，避免 404 破图 */
  const probe = new Image()
  probe.onload = () => applyFavicon('/favicon-private.ico')
  probe.onerror = () => applyFavicon('/favicon.ico')
  probe.src = '/favicon-private.ico'
} else {
  applyFavicon('/favicon.ico')
}

const app = createApp(App)

app.use(ElementPlus, {
  locale: zhCn,
})
app.use(router)

app.mount('#app')