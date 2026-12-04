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
import { ref, computed, inject, watch, onUnmounted, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { GenealogyDB } from '../utils/db'
import { engineDataFromDb } from '../utils/engineAdapter'

const { state, actions } = inject('store')

/* ============ 数据参数（宿主独有：适配层裁剪参数） ============ */
const startGeneration = ref(1)
const rangeCount = ref('all')
const includeDaughters = ref(true)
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

async function reloadData() {
  if (!eng) return
  const db = GenealogyDB.getDb()
  if (!db) {
    ElMessage.warning('数据库未加载')
    return
  }
  const endGen = rangeCount.value === 'all' ? Infinity : startGeneration.value + (+rangeCount.value) - 1
  const { people, order } = engineDataFromDb(db, {
    includeDaughters: includeDaughters.value,
    startGen: startGeneration.value,
    endGen
  })
  await eng.setData({ people, order })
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
    /* 谱名/卷号/堂号等族谱信息由用户在引擎自带设置面板填写（引擎自行持久化），宿主不推送 */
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

/* 数据参数变化 → 重新适配并推送引擎 */
watch([startGeneration, rangeCount, includeDaughters], () => { if (eng) reloadData() })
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
  background: var(--color-neutral-50);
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
  background: white;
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
  background: white;
  border: 1px solid var(--color-neutral-200);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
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
  background: white;
  border: 1px solid var(--color-neutral-200);
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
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
  background: white;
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

/* 引擎加载失败 */
.engine-error {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  background: white;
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
