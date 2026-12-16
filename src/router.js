import { createRouter, createWebHistory } from 'vue-router'
import { siteConfig, isPrivate } from './utils/siteConfig'
import { authState, refreshMe, hasViewPerm } from './utils/auth'
import { ensureOnlineDbData } from './utils/onlineDb'
import Home from './views/Home.vue'
import Management from './views/Management.vue'
import Chart from './views/Chart.vue'
import PrintExport from './views/PrintExport.vue'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: Home,
    meta: { title: '首页' }
  },
  {
    path: '/management',
    name: 'Management',
    component: Management,
    meta: { title: '族谱管理' }
  },
  {
    path: '/chart',
    name: 'Chart',
    component: Chart,
    meta: { title: '吊线图' }
  },
  {
    path: '/print',
    name: 'PrintExport',
    component: PrintExport,
    meta: { title: '排版打印' }
  },
  {
    path: '/pricing',
    name: 'Pricing',
    component: () => import('./views/Pricing.vue'),
    meta: { title: '打印服务' }
  },
  {
    path: '/pay',
    name: 'Pay',
    component: () => import('./views/Pay.vue'),
    meta: { title: '订单支付' }
  },
  {
    path: '/pay/result',
    name: 'PayResult',
    component: () => import('./views/PayResult.vue'),
    meta: { title: '支付结果' }
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('./views/Login.vue'),
    meta: { title: '用户登录' }
  },
  {
    path: '/account',
    name: 'Account',
    component: () => import('./views/Account.vue'),
    meta: { title: '用户中心' }
  },
  {
    path: '/statistics',
    name: 'Statistics',
    component: () => import('./views/Statistics.vue'),
    meta: { title: '数据统计' }
  },
  {
    path: '/map',
    name: 'MapDashboard',
    component: () => import('./views/MapDashboard.vue'),
    meta: { title: '沉眠地图' }
  },
  {
    path: '/noaccess',
    name: 'NoAccess',
    component: () => import('./views/NoAccess.vue'),
    meta: { title: '暂无访问权限' }
  }
]

/* 私版需要「族谱查看权」才能进入的数据页；公版不设防。
 * 首屏公开：首页 / 打印服务 / 支付 / 用户中心 / 登录 / 无权限提示页均不在名单内。 */
const VIEW_GUARD_PATHS = new Set(['/management', '/chart', '/map', '/statistics', '/print'])

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach(async (to, from, next) => {
  /* 标签页标题：页面名 - 站名 - 副标题（副标题为空则省略） */
  const parts = [to.meta.title || '', siteConfig.copy.siteName, siteConfig.copy.subtitle].filter(Boolean)
  document.title = parts.join(' - ')

  /* 公版完全不拦；私版仅对数据页设防，首页/打印服务/支付等保持公开 */
  if (!isPrivate() || !VIEW_GUARD_PATHS.has(to.path)) return next()

  /* 无 token → 打开登录灯箱并记回跳地址；/login 会原地弹灯箱并回来源页 */
  if (!authState.token) {
    return next({ path: '/login', query: { redirect: to.fullPath } })
  }

  /* 有 token：以服务端为准刷新会话（失效会自动清会话），再判查看权，
   * 防止本地缓存的 perm.view 被篡改而越权 */
  try { await refreshMe() } catch { /* 网络异常时按本地态兜底，服务端仍会拦数据 */ }

  if (!authState.token) {
    return next({ path: '/login', query: { redirect: to.fullPath } })
  }
  if (!hasViewPerm()) {
    return next({ path: '/noaccess' })
  }

  /* 有查看权：确保在线库已加载（登录成功后首次进数据页即可看到族谱） */
  ensureOnlineDbData()
  next()
})

export default router