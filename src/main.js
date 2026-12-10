import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'
import App from './App.vue'
import router from './router'
import './assets/main.css'
import { initFavicon } from './utils/siteConfig'

/* favicon：公版默认 /favicon.ico；私版（SITE_MODE=private）用 /favicon-private.ico，
 * 私版图标缺失时回退默认。用 JS 动态切换而非 index.html 静态替换，是为了同时兼容
 * 构建期 VITE_SITE_MODE 与运行时 window.__APP_ENV__.SITE_MODE 两种注入方式。
 * 逻辑统一在 siteConfig.initFavicon，站内 LOGO 复用同一响应式地址，保证与标签图标一致。 */
initFavicon()

const app = createApp(App)

app.use(ElementPlus, {
  locale: zhCn,
})
app.use(router)

app.mount('#app')