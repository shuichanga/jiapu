/* 族谱文件夹句柄持久化
 * 把最近一次使用的目录句柄连同当时打开的 .db 文件名存入 IndexedDB。
 * FileSystemDirectoryHandle 可被结构化克隆，这是浏览器官方支持的跨会话恢复方式。
 * 注意：恢复出的句柄在读写前通常仍需一次用户手势重新授权（requestPermission），
 * 这是浏览器安全策略，无法绕过；这里只做到"点一下即可恢复"，不再弹目录选择器。 */

const DB_NAME = 'jiapu-dir-handles'
const STORE = 'folders'
const LAST_KEY = 'last'

function openStoreDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null)
      return
    }
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const database = req.result
      if (!database.objectStoreNames.contains(STORE)) {
        database.createObjectStore(STORE)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

/* 读取上次使用的 { handle, dbName, savedAt }，没有或出错返回 null */
export async function getLastFolder() {
  const database = await openStoreDb()
  if (!database) return null
  return new Promise((resolve) => {
    try {
      const req = database.transaction(STORE, 'readonly').objectStore(STORE).get(LAST_KEY)
      req.onsuccess = () => resolve(req.result || null)
      req.onerror = () => resolve(null)
    } catch (e) {
      resolve(null)
    }
  })
}

/* 记住最近使用的文件夹与库文件名 */
export async function setLastFolder(handle, dbName) {
  const database = await openStoreDb()
  if (!database || !handle) return false
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put({ handle, dbName: dbName || null, savedAt: Date.now() }, LAST_KEY)
      tx.oncomplete = () => resolve(true)
      tx.onerror = () => resolve(false)
    } catch (e) {
      resolve(false)
    }
  })
}

/* 清除记忆（换库异常时兜底） */
export async function clearLastFolder() {
  const database = await openStoreDb()
  if (!database) return false
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(LAST_KEY)
      tx.oncomplete = () => resolve(true)
      tx.onerror = () => resolve(false)
    } catch (e) {
      resolve(false)
    }
  })
}

/* 查询已恢复句柄的授权状态：'granted' | 'prompt' | 'denied' | 'unsupported' */
export async function queryFolderPermission(handle, mode = 'readwrite') {
  if (!handle || typeof handle.queryPermission !== 'function') return 'unsupported'
  try {
    return await handle.queryPermission({ mode })
  } catch (e) {
    return 'prompt'
  }
}

/* 必须在用户手势中调用；返回是否拿到授权 */
export async function requestFolderPermission(handle, mode = 'readwrite') {
  if (!handle || typeof handle.requestPermission !== 'function') return false
  try {
    return (await handle.requestPermission({ mode })) === 'granted'
  } catch (e) {
    return false
  }
}

/* 列出文件夹内的 .db / .sqlite 文件 */
export async function listDbFiles(dirHandle) {
  const files = []
  if (!dirHandle || typeof dirHandle.values !== 'function') return files
  try {
    for await (const entry of dirHandle.values()) {
      if (entry.kind === 'file' && /\.(db|sqlite)$/i.test(entry.name)) {
        files.push({ name: entry.name, handle: entry })
      }
    }
  } catch (e) {
    /* 无权限或不支持枚举时返回空列表，由上层回退到手选 */
  }
  return files
}
