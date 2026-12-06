import { createRouter, createWebHistory } from 'vue-router'
import { siteConfig } from './utils/siteConfig'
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
    meta: { title: '人员管理' }
  },
  {
    path: '/chart',
    name: 'Chart',
    component: Chart,
    meta: { title: '世系图' }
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
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  /* 标签页标题：页面名 - 站名 - 副标题（副标题为空则省略） */
  const parts = [to.meta.title || '', siteConfig.copy.siteName, siteConfig.copy.subtitle].filter(Boolean)
  document.title = parts.join(' - ')
  next()
})

export default router