import { createRouter, createWebHistory } from 'vue-router'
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
    meta: { title: '输出设置' }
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
    meta: { title: '墓地地图' }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  document.title = to.meta.title + ' - 家族族谱管理系统'
  next()
})

export default router