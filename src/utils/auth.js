import { reactive } from 'vue'
import { env } from './siteConfig'

/* ================================================================
 * 会话客户端（AUTH）：登录/注册/会话/权限，token 存 localStorage。
 *   - 后端接口：POST /api/auth/register|login|logout|consume-print、GET /api/auth/me
 *   - perm = { print, expiresAt, sync, view, quota, used }：
 *     view = 私版族谱查看权，站长后台单独授予；前端路由守卫与在线库下载均校验此位
 *     expiresAt=null 表示不限期；quota!=null 表示次数包记账（used 已用），
 *     quota 与会员并存（先扣次数），quota=null 表示从未购买次数包
 *   - plan = 最近一次开通的套餐 id（single/count/month/year/forever）
 *   - 未配置 API_BASE 时所有请求返回占位错误，页面自行保留占位提示
 * ================================================================ */

const TOKEN_KEY = 'zp_auth_token'
const USER_KEY = 'zp_auth_user'

function readLocal(key) {
  try { return localStorage.getItem(key) || '' } catch { return '' }
}

function readCachedUser() {
  try {
    const u = JSON.parse(localStorage.getItem(USER_KEY) || 'null')
    return u && typeof u === 'object' ? u : null
  } catch { return null }
}

const cached = readCachedUser()

function permFromServer(perm) {
  return {
    print: Boolean(perm?.print),
    expiresAt: perm?.expiresAt || null,
    sync: Boolean(perm?.sync),
    view: Boolean(perm?.view),
    quota: perm?.quota != null ? Number(perm.quota) : null,
    used: perm?.used != null ? Number(perm.used) : 0
  }
}

export const authState = reactive({
  token: readLocal(TOKEN_KEY),
  username: cached?.username || '',
  nickname: cached?.nickname || '',
  avatar: cached?.avatar || '',
  plan: cached?.plan || null,
  perm: permFromServer(cached?.perm)
})

function saveSession({ token, username, nickname, avatar, perm, plan }) {
  authState.token = token
  authState.username = username || ''
  authState.nickname = nickname || ''
  authState.avatar = avatar || ''
  authState.plan = plan || null
  authState.perm = permFromServer(perm)
  try {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_KEY, JSON.stringify({ username: authState.username, nickname: authState.nickname, avatar: authState.avatar, plan: authState.plan, perm: authState.perm }))
  } catch { /* 隐私模式等场景下容忍 */ }
}

function clearSession() {
  authState.token = ''
  authState.username = ''
  authState.nickname = ''
  authState.avatar = ''
  authState.plan = null
  authState.perm = { print: false, expiresAt: null, sync: false, view: false, quota: null, used: 0 }
  try {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  } catch { /* 同上 */ }
}

/* 统一请求：自动带 Authorization；返回 { ok, status, data|error, message } */
export async function apiFetch(path, { method = 'GET', body } = {}) {
  if (!env.apiBase) return { ok: false, status: 0, message: '用户系统未开放' }
  const headers = { 'Content-Type': 'application/json' }
  if (authState.token) headers.Authorization = 'Bearer ' + authState.token
  try {
    const res = await fetch(env.apiBase + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    })
    const data = await res.json().catch(() => ({}))
    return { ok: res.ok, status: res.status, ...data }
  } catch {
    return { ok: false, status: 0, message: '网络异常，请稍后重试' }
  }
}

export async function login(username, password) {
  const r = await apiFetch('/api/auth/login', { method: 'POST', body: { username, password } })
  if (r.ok && r.token) saveSession(r)
  return r
}

/* 注册成功不自动登录，由调用方紧接着 login（后端注册仅返回 username） */
export async function register(username, password) {
  return apiFetch('/api/auth/register', { method: 'POST', body: { username, password } })
}

export async function logout() {
  const r = await apiFetch('/api/auth/logout', { method: 'POST' })
  clearSession()
  return r
}

/* 会话校验 + 权限刷新：支付回调开通后回到本站时同步最新 perm；失效自动清会话 */
export async function refreshMe() {
  if (!authState.token) return { ok: false, status: 0, message: '未登录' }
  const r = await apiFetch('/api/auth/me')
  if (r.ok) {
    authState.username = r.username || ''
    authState.nickname = r.nickname || ''
    authState.avatar = r.avatar || ''
    authState.plan = r.plan || null
    authState.perm = permFromServer(r.perm)
    try { localStorage.setItem(USER_KEY, JSON.stringify({ username: authState.username, nickname: authState.nickname, avatar: authState.avatar, plan: authState.plan, perm: authState.perm })) } catch { /* 忽略 */ }
  } else if (r.status === 401) {
    clearSession()
  }
  return r
}

/* 修改账号资料（昵称/头像）：字段语义 缺省=不改、''=清除；成功后同步本地会话缓存 */
export async function updateProfile({ nickname, avatar } = {}) {
  const r = await apiFetch('/api/auth/profile', { method: 'POST', body: { nickname, avatar } })
  if (r.ok) {
    if (nickname !== undefined) authState.nickname = String(nickname).trim()
    if (avatar !== undefined) authState.avatar = avatar || ''
    try { localStorage.setItem(USER_KEY, JSON.stringify({ username: authState.username, nickname: authState.nickname, avatar: authState.avatar, plan: authState.plan, perm: authState.perm })) } catch { /* 忽略 */ }
  }
  return r
}

/* 修改密码：成功后全端会话作废，调用方需清本地会话并引导重新登录 */
export async function changePassword(oldPassword, newPassword) {
  return apiFetch('/api/auth/password', { method: 'POST', body: { oldPassword, newPassword } })
}

/* perm.print 是否有效：次数包用户看剩余次数（quota!=null 才按次数判），会员看有效期 */
export function hasPrintPerm() {
  const perm = authState.perm
  if (!perm.print) return false
  if (perm.quota != null) return Number(perm.used || 0) < Number(perm.quota)
  if (perm.expiresAt) {
    const t = Date.parse(perm.expiresAt)
    if (Number.isFinite(t) && t <= Date.now()) return false
  }
  return true
}

/* 剩余打印次数：次数包用户返回数字，其他套餐返回 null（不限次） */
export function remainingPrints() {
  const perm = authState.perm
  if (perm.quota == null) return null
  return Math.max(0, Number(perm.quota) - Number(perm.used || 0))
}

/* 打印/导出扣次（服务端记账，幂等由服务端会话保证）：
 * 成功后用返回值同步本地剩余次数 */
export async function consumePrint() {
  const r = await apiFetch('/api/auth/consume-print', { method: 'POST', body: {} })
  if (r.ok) {
    if (r.remaining != null) authState.perm.used = Number(authState.perm.quota) - Number(r.remaining)
    try { localStorage.setItem(USER_KEY, JSON.stringify({ username: authState.username, plan: authState.plan, perm: authState.perm })) } catch { /* 忽略 */ }
  }
  return r
}

/* perm.sync：站长（在线库发布）权限，无过期概念 */
export function hasSyncPerm() {
  return authState.perm.sync === true
}

/* perm.view：私版族谱查看权，无过期概念；未登录或后台未授予时为 false */
export function hasViewPerm() {
  return Boolean(authState.token) && authState.perm.view === true
}

/* 登录回跳地址：只接受本站路径（以 / 开头且非协议写法），防开放跳转 */
export function safeRedirect(raw) {
  const s = typeof raw === 'string' ? raw : ''
  if (s.startsWith('/') && !s.startsWith('//') && !s.includes('://')) return s
  return '/'
}
