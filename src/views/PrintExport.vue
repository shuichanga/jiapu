<template>
  <div class="print-page">
    <main class="page-main" v-if="state.dbLoaded">
      <!-- 引擎 iframe：导航/体例/纸型/封面/打印全用引擎自带 UI -->
      <div class="engine-area">
        <div v-if="engineError" class="engine-error">
          <p>排版引擎加载失败</p>
          <p class="engine-error-detail">{{ engineError }}</p>
          <el-button size="small" @click="retryEngine">重试</el-button>
        </div>
        <div v-else class="engine-mount" ref="mountRef"></div>

        <!-- 数据参数悬浮窗：宿主独有（适配层裁剪参数），可折叠 -->
        <div v-if="paramsOpen" class="param-float">
          <div class="param-head">
            <span class="param-title">排版数据</span>
            <button class="param-toggle" @click="paramsOpen = false" aria-label="收起参数">收起</button>
          </div>
          <label class="param-item">
            <span class="param-label">起始代数</span>
            <select v-model.number="startGeneration" class="param-select">
              <option v-for="gen in generationOptions" :key="gen" :value="gen">第{{ gen }}代</option>
            </select>
          </label>
          <label class="param-item">
            <span class="param-label">代数范围</span>
            <select v-model="rangeCount" class="param-select">
              <option value="all">全部</option>
              <option v-for="n in rangeOptions" :key="n" :value="n">{{ n }}代</option>
            </select>
          </label>
          <label class="param-item param-switch">
            <el-switch v-model="includeDaughters" />
            <span class="param-label">女儿入谱</span>
          </label>
          <label class="param-item param-switch">
            <el-switch
              v-model="frontSource"
              active-value="db"
              inactive-value="engine"
            />
            <span class="param-label">文页来源：{{ frontSource === 'db' ? '数据库' : '引擎' }}</span>
          </label>
          <p class="param-tip">
            {{ frontSource === 'db'
              ? '数据库模式：书名、堂号、序、凡例及像赞画像在「族谱管理 → 谱首文页」录入；留空字段沿用引擎设置项手输值。'
              : '引擎模式：书名、堂号、文页与像赞画像均取引擎设置栏内容，请在引擎设置面板中编辑。' }}
          </p>
          <p class="param-meta" v-if="personCount">适配 {{ personCount }} 人</p>
        </div>
        <button v-else class="param-float-collapsed" @click="paramsOpen = true">排版数据</button>
      </div>
    </main>

    <el-empty v-else description="请先打开数据库" :image-size="200">
      <el-button type="primary" @click="handleOpenDb">打开数据库</el-button>
    </el-empty>
  </div>
</template>

<script setup>
import { ref, computed, inject, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { GenealogyDB } from '../utils/db'
import { engineDataFromDb, settingsFromDb, imagesFromDb } from '../utils/engineAdapter'
import { authState, refreshMe, hasPrintPerm, consumePrint } from '../utils/auth'

const { state, actions } = inject('store')
const router = useRouter()

/* ============ 数据参数（宿主独有：适配层裁剪参数） ============ */
const startGeneration = ref(1)
const rangeCount = ref('all')
const includeDaughters = ref(true)
/* 文页来源：db=数据库（唯一真相源），engine=引擎 localStorage 手输内容 */
const frontSource = ref('db')
const rangeOptions = [1, 2, 3, 5, 10]
const personCount = ref(0)
const paramsOpen = ref(true)

const maxGeneration = computed(() => {
  if (!state.dbLoaded) return 1
  const rows = GenealogyDB.getAllPersons()
  return rows.reduce((m, p) => Math.max(m, +p.generation || 1), 1)
})
const generationOptions = computed(() => {
  const list = []
  for (let i = 1; i <= maxGeneration.value; i++) list.push(i)
  return list
})

/* ============ 引擎生命周期 ============ */
const mountRef = ref(null)
const engineError = ref('')

let eng = null
let resizeObserver = null
let resizeTimer = null

function loadEngineLoader() {
  if (window.ZPGenealogy) return Promise.resolve(window.ZPGenealogy)
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = '/genealogy/genealogy-engine.js'
    s.onload = () => resolve(window.ZPGenealogy)
    s.onerror = () => reject(new Error('无法加载 /genealogy/genealogy-engine.js（请检查 ENGINE_LOCAL_DIR 引擎产物路径）'))
    document.head.appendChild(s)
  })
}

/* 引擎在 iframe 内监听 window.resize 触发 fit() 重适配；
 * iframe 尺寸变化不会自动触发其内部 resize 事件，宿主显式通知 */
function notifyEngineResize() {
  const win = eng?.iframe?.contentWindow
  if (win) {
    try { win.dispatchEvent(new Event('resize')) } catch (e) { /* 引擎未就绪时忽略 */ }
  }
}
const notifyResizeSoon = () => {
  clearTimeout(resizeTimer)
  resizeTimer = setTimeout(notifyEngineResize, 150)
}

/* 按当前来源推送文页与配图：
 * db    → settingsFromDb(db) 组装补丁 + setImages(imagesFromDb) 推送像赞图（图片走独立内存通道，不进 localStorage）
 * engine → 从同源 iframe 的 localStorage 现读原文页三块灌回内存 S，再 loadImages() 读引擎 IndexedDB 的图
 * 两者都只改引擎内存，不落 localStorage；人物数据走另一条 setData 通道，互不干扰。 */
async function applyFrontSource(db) {
  if (!eng || !db) return
  if (frontSource.value === 'db') {
    await eng.setSettings(settingsFromDb(db))
    /* 像赞图：从 .db 读相对路径 → getPhoto 读 dataURL → 独立通道推引擎内存 */
    try {
      const imagePatch = await imagesFromDb(db, path => GenealogyDB.getPhoto(path))
      if (eng.setImages) await eng.setImages(imagePatch.images)
    } catch (e) { /* 图片加载失败不阻断排版 */ }
    return
  }
  let patch = { prefaces: [], postfaces: [] }
  try {
    const win = eng.iframe?.contentWindow
    const saved = JSON.parse(win?.localStorage?.getItem('zp-settings-v1') || '{}')
    /* 书名与卷次 6 字段 + 封面作者：整块读回，保证切到引擎档后书名不丢 */
    if (saved.book && typeof saved.book === 'object') {
      const book = {}
      for (const k of ['pu', 'spinePu', 'juan', 'fang', 'tang', 'year']) {
        if (typeof saved.book[k] === 'string' && saved.book[k].trim()) book[k] = saved.book[k]
      }
      if (Object.keys(book).length) patch.book = book
    }
    if (saved.cover && typeof saved.cover.author === 'string' && saved.cover.author.trim()) {
      patch.cover = { author: saved.cover.author }
    }
    patch.prefaces = Array.isArray(saved.prefaces) ? saved.prefaces : []
    patch.postfaces = Array.isArray(saved.postfaces) ? saved.postfaces : []
  } catch (e) {
    /* 读不到就用空文页，不阻断排版 */
  }
  await eng.setSettings(patch)
  /* 引擎档：读引擎自身 IndexedDB 里面板上传的像赞图 */
  try { if (eng.loadImages) await eng.loadImages() } catch (e) { /* 无图库不阻断 */ }
}

async function reloadData() {
  if (!eng) return
  const db = GenealogyDB.getDb()
  if (!db) {
    ElMessage.warning('数据库未加载')
    return
  }
  const endGen = rangeCount.value === 'all' ? Infinity : startGeneration.value + (+rangeCount.value) - 1
  const { people, order, autoBio } = engineDataFromDb(db, {
    includeDaughters: includeDaughters.value,
    startGen: startGeneration.value,
    endGen
  })
  await eng.setData({ people, order, autoBio })
  await applyFrontSource(db)
  personCount.value = order.length
  if (!order.length) ElMessage.info('当前代数范围内没有可排版的人员')
  /* 重建书页后按当前 iframe 尺寸重新适配 */
  requestAnimationFrame(() => requestAnimationFrame(notifyEngineResize))
}

async function initEngine() {
  if (eng || !GenealogyDB.isLoaded()) return
  engineError.value = ''
  try {
    const ZP = await loadEngineLoader()
    await nextTick()
    if (!mountRef.value) return
    const inner = document.createElement('div')
    inner.className = 'engine-mount-inner'
    mountRef.value.appendChild(inner)
    eng = ZP.create({ mount: inner, src: '/genealogy/index.html', width: '100%', height: '100%' })
    await eng.ready
    /* 文页按来源开关推送（数据库 / 引擎 localStorage），谱名/卷号等其余设置保留引擎面板自填值 */
    installPrintGate()
    await reloadData()
    /* 加载完成、布局稳定后再适配一次，并监听宿主侧尺寸变化 */
    requestAnimationFrame(() => requestAnimationFrame(notifyEngineResize))
    resizeObserver = new ResizeObserver(notifyResizeSoon)
    resizeObserver.observe(mountRef.value)
  } catch (e) {
    engineError.value = e?.message || String(e)
    teardown()
  }
}

function teardown() {
  clearTimeout(resizeTimer)
  if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null }
  if (eng) { eng.destroy(); eng = null }
  if (mountRef.value) mountRef.value.innerHTML = ''
  personCount.value = 0
}

/* ============ 打印/导出权限拦截 ============
 * 鉴权前置到「引擎设置 print-cv 类」之前：
 * 不再改写引擎的 window.print（改写会把同步打印变成异步，封面导出时引擎 600ms 的
 * 样式恢复定时器会抢在鉴权完成后的真正打印之前执行，导致打出来仍是正文）。
 * 改为 eng.ready 后向同源 iframe 注入鉴权闸门 __zpPrintGate（async → boolean）：
 * 引擎每个打印入口先 await 闸门，通过后才同步设置 print-cv/@page 并调用原生 window.print。
 * 本地预览（vite dev / 本机 preview）免登录放行，部署到正式域名后自动失效。 */
function installPrintGate() {
  const win = eng?.iframe?.contentWindow
  if (!win || win.__zpPrintGateInstalled) return
  win.__zpPrintGateInstalled = true
  win.__zpPrintGate = gatePrint
}

/* 本地预览免登录：vite dev（编译期常量，生产构建恒 false）或本机回环地址直接放行。
 * 部署到正式域名后 hostname 非回环，自动恢复完整鉴权，不会影响线上。
 * 需要在本地验证登录/扣次流程时，URL 加 ?printAuth=1 强制走正常鉴权。 */
function isLocalPreview() {
  try {
    if (new URL(location.href).searchParams.get('printAuth') === '1') return false
  } catch { /* 无 location 时忽略 */ }
  if (import.meta.env.DEV) return true
  if (typeof location === 'undefined') return false
  const h = String(location.hostname || '').toLowerCase()
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]'
}

/* 返回 true=放行打印，false=已拦截（登录/购买引导由弹窗负责） */
async function gatePrint() {
  if (isLocalPreview()) return true
  /* 已登录但权限刚开通（支付回调后回跳）→ 先刷新一次会话再放行 */
  if (authState.token) await refreshMe()
  if (hasPrintPerm()) {
    /* 服务端扣次（次数包记账）：QUOTA_EXCEEDED 明确拦截；
     * 网络/存储异常放行不扣（fail-open），避免误伤已付费用户 */
    const r = await consumePrint()
    if (r.ok || (r.status !== 403 && r.status !== 401)) return true
    await refreshMe().catch(() => {})
    try {
      await ElMessageBox.confirm(
        '打印次数已用完，购买次数包或会员后即可继续打印导出。',
        '次数已用完',
        { confirmButtonText: '去购买', cancelButtonText: '取消', type: 'info' }
      )
    } catch { return false }
    router.push('/pricing')
    return false
  }
  if (!authState.token) {
    try {
      await ElMessageBox.confirm(
        '打印与导出 PDF 需要登录后使用，是否登录？',
        '需要登录',
        { confirmButtonText: '登录', cancelButtonText: '取消', type: 'info' }
      )
    } catch { return false }
    /* 原地弹出登录灯箱，登录成功后留在本页，再次点击打印即可 */
    actions.openLoginDialog()
    return false
  } else {
    const exhausted = authState.perm.quota != null && Number(authState.perm.used || 0) >= Number(authState.perm.quota)
    try {
      await ElMessageBox.confirm(
        exhausted ? '打印次数已用完，购买次数包或会员后即可继续打印导出。' : '当前账号暂无打印权限。开通后即可打印排版结果与导出 PDF。',
        exhausted ? '次数已用完' : '需要开通打印服务',
        { confirmButtonText: '去开通', cancelButtonText: '取消', type: 'info' }
      )
    } catch { return false }
    router.push('/pricing')
    return false
  }
}

/* 回到本页时同步一次权限（支付回调开通后重试打印即可放行） */
onMounted(() => { if (authState.token) refreshMe().catch(() => {}) })

function retryEngine() {
  teardown()
  initEngine()
}

/* ============ 交互 ============ */
const handleOpenDb = async () => {
  const success = await GenealogyDB.openFile()
  if (success) {
    actions.setDbLoaded(true)
    ElMessage.success('数据库加载成功')
  }
}

/* 数据参数变化 → 重新适配并推送引擎
 * 文页来源切换只推 settings（不重新 setData），人物数据与翻页位置不受影响 */
watch([startGeneration, rangeCount, includeDaughters], () => { if (eng) reloadData() })
watch(frontSource, () => {
  if (!eng) return
  const db = GenealogyDB.getDb()
  if (db) applyFrontSource(db)
})
watch(() => state.dbLoaded, v => {
  if (v) nextTick(initEngine)
  else teardown()
}, { immediate: true })

onUnmounted(teardown)
</script>

<style scoped>
.print-page {
  height: calc(100vh - 60px);
  display: flex;
  flex-direction: column;
  background: transparent; /* 透出全局宣纸底与远山，不再用冷白覆盖 */
}

.page-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* 引擎占满剩余空间 */
.engine-area {
  flex: 1;
  min-height: 0;
  position: relative;
  background: var(--color-surface-solid);
}

.engine-mount {
  width: 100%;
  height: 100%;
}

/* 动态创建的挂载层不带 scoped 属性，需用 :deep 命中 */
.engine-mount :deep(.engine-mount-inner) {
  width: 100%;
  height: 100%;
}

/* 数据参数悬浮窗（左上角，避开引擎工具栏） */
.param-float {
  position: absolute;
  top: 56px;
  left: var(--space-4);
  z-index: 10;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  /* 半透明毛玻璃：透出引擎谱纸底色，同时保证文字/控件清晰 */
  background: rgba(255, 255, 255, 0.72);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.65);
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.16);
}

.param-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
}

.param-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-neutral-900);
}

.param-toggle {
  background: none;
  border: none;
  font-size: 12px;
  color: var(--color-neutral-500);
  cursor: pointer;
  padding: 2px 4px;
  border-radius: 4px;
}

.param-toggle:hover {
  color: var(--color-primary);
  background: var(--el-color-primary-light-9);
}

.param-float-collapsed {
  position: absolute;
  top: 56px;
  left: var(--space-4);
  z-index: 10;
  padding: var(--space-2) var(--space-3);
  background: rgba(255, 255, 255, 0.72);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.65);
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  font-size: 13px;
  color: var(--color-neutral-500);
  cursor: pointer;
}

.param-float-collapsed:hover {
  color: var(--color-primary);
  border-color: var(--color-primary);
}

.param-item {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.param-label {
  font-size: 13px;
  color: var(--color-neutral-500);
  white-space: nowrap;
}

.param-select {
  padding: var(--space-1) var(--space-2);
  border: 1px solid var(--color-neutral-300);
  border-radius: 6px;
  font-size: 13px;
  background: var(--color-surface-solid);
  cursor: pointer;
  transition: border-color 0.2s;
}

.param-select:focus {
  outline: none;
  border-color: var(--color-primary);
}

.param-switch {
  cursor: pointer;
}

.param-meta {
  margin: 0;
  font-size: 12px;
  color: var(--color-neutral-400);
}

/* 文页来源说明：数据库档提示去族谱管理录入，避免用户在引擎面板白填 */
.param-tip {
  margin: 0;
  max-width: 260px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--color-neutral-500);
}

/* 引擎加载失败 */
.engine-error {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  background: var(--color-surface-solid);
  color: var(--color-error);
  font-weight: 600;
}

.engine-error-detail {
  font-weight: 400;
  font-size: 13px;
  color: var(--color-neutral-500);
  max-width: 520px;
  text-align: center;
}
</style>
