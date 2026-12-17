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
  /* 用户已打开本地库：不再用在线库覆盖，否则每次切页（含排版页返回族谱管理）都会重置回在线库。
   * 以 GenealogyDB.getDbSource() 为准（真正持有 db 实例），store 仅镜像可能滞后；
   * 本地库可编辑，属用户当前工作区，优先级高于在线只读展示。 */
  if (GenealogyDB.isLoaded() && GenealogyDB.getDbSource() === 'local') {
    if (store.state.dbSource !== 'local') store.actions.setDbSource('local')
    return false
  }
  if (!authState.token) return false
  if (loadingPromise) return loadingPromise

  loadingPromise = (async () => {
    try {
      /* 请求飞行期间用户可能已打开本地库：加载完成后再校验一次，避免覆盖当前工作区 */
      if (GenealogyDB.isLoaded() && GenealogyDB.getDbSource() === 'local') {
        if (store.state.dbSource !== 'local') store.actions.setDbSource('local')
        return false
      }
      await GenealogyDB.loadOnlineDb(env.dbOnlineUrl, authState.token)
      if (GenealogyDB.isLoaded() && GenealogyDB.getDbSource() === 'local') {
        if (store.state.dbSource !== 'local') store.actions.setDbSource('local')
        return false
      }
      store.actions.setDbSource('online')
      store.actions.setDbLoaded(true)
      store.actions.setOnlineError('')
      return true
    } catch (e) {
      store.actions.setOnlineError(e?.message || String(e))
      /* 失败时若本地库已在，保留本地态，不误清成 none */
      if (!(GenealogyDB.isLoaded() && GenealogyDB.getDbSource() === 'local')) {
        store.actions.setDbSource('none')
        store.actions.setDbLoaded(false)
      }
      return false
    } finally {
      loadingPromise = null
    }
  })()
  return loadingPromise
}

export default { ensureOnlineDbData }
