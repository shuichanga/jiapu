import { reactive } from 'vue'
import { env } from './siteConfig'

/* ================================================================
 * 会话客户端（AUTH）：登录/注册/会话/权限，token 存 localStorage。
 *   - 后端接口：POST /api/auth/register|login|logout、GET /api/auth/me
 *   - perm = { print: boolean, expiresAt: ISO|null }，expiresAt 为 null 表示永久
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

export const authState = reactive({
  token: readLocal(TOKEN_KEY),
  username: cached?.username || '',
  perm: {
    print: Boolean(cached?.perm?.print),
    expiresAt: cached?.perm?.expiresAt || null,
    sync: Boolean(cached?.perm?.sync)
  }
})

function saveSession({ token, username, perm }) {
  authState.token = token
  authState.username = username || ''
  authState.perm = {
    print: Boolean(perm?.print),
    expiresAt: perm?.expiresAt || null,
    sync: Boolean(perm?.sync)
  }
  try {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_KEY, JSON.stringify({ username: authState.username, perm: authState.perm }))
  } catch { /* 隐私模式等场景下容忍 */ }
}

function clearSession() {
  authState.token = ''
  authState.username = ''
  authState.perm = { print: false, expiresAt: null }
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
    authState.perm = {
      print: Boolean(r.perm?.print),
      expiresAt: r.perm?.expiresAt || null,
      sync: Boolean(r.perm?.sync)
    }
    try { localStorage.setItem(USER_KEY, JSON.stringify({ username: authState.username, perm: authState.perm })) } catch { /* 忽略 */ }
  } else if (r.status === 401) {
    clearSession()
  }
  return r
}

/* perm.print 是否有效（年度会员到期后视为无权限） */
export function hasPrintPerm() {
  const { print, expiresAt } = authState.perm
  if (!print) return false
  if (expiresAt) {
    const t = Date.parse(expiresAt)
    if (Number.isFinite(t) && t <= Date.now()) return false
  }
  return true
}

/* perm.sync：站长（在线库发布）权限，无过期概念 */
export function hasSyncPerm() {
  return authState.perm.sync === true
}

/* 登录回跳地址：只接受本站路径（以 / 开头且非协议写法），防开放跳转 */
export function safeRedirect(raw) {
  const s = typeof raw === 'string' ? raw : ''
  if (s.startsWith('/') && !s.startsWith('//') && !s.includes('://')) return s
  return '/'
}
