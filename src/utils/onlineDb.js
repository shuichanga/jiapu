import { GenealogyDB } from './db'
import { authState } from './auth'
import { env, isPrivate } from './siteConfig'
import store from './store'

/* 私版在线库按需加载：集中到一处，供路由守卫（进入数据页时）与 App.vue 启动共用。
 * 服务端 /api/online-db 已加鉴权（perm.view），这里必须带登录 token；
 * 未登录 / 无权限不加载，也不报错打扰公开页访客。 */
let loadingPromise = null

export async function ensureOnlineDbData() {
  if (!isPrivate() || !env.dbOnlineUrl) return false
  if (store.state.dbLoaded && store.state.dbSource === 'online') return true
  if (!authState.token) return false
  if (loadingPromise) return loadingPromise

  loadingPromise = (async () => {
    try {
      await GenealogyDB.loadOnlineDb(env.dbOnlineUrl, authState.token)
      store.actions.setDbSource('online')
      store.actions.setDbLoaded(true)
      store.actions.setOnlineError('')
      return true
    } catch (e) {
      store.actions.setOnlineError(e?.message || String(e))
      store.actions.setDbSource('none')
      store.actions.setDbLoaded(false)
      return false
    } finally {
      loadingPromise = null
    }
  })()
  return loadingPromise
}

export default { ensureOnlineDbData }
