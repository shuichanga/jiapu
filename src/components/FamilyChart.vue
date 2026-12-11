<template>
  <div class="family-chart">
    <div class="chart-header">
      <h3 class="section-title">吊线图</h3>
      <div class="chart-controls">
        <el-button size="small" @click="zoomIn">
          <el-icon><Plus /></el-icon>
        </el-button>
        <el-button size="small" @click="zoomOut">
          <el-icon><Minus /></el-icon>
        </el-button>
        <el-button size="small" @click="fitView">重置</el-button>
        <el-button type="primary" size="small" @click="$emit('open-db')">
          <el-icon><FolderOpened /></el-icon>
          打开数据库
        </el-button>
        <el-button size="small" @click="$emit('refresh')">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </div>
    </div>

    <!-- 吊线图视口：垂珠竖折线（引擎挂轴图式）：始祖在上、后代向下、兄弟横串、配偶珠垂挂夫珠正下方 -->
    <div
      ref="viewportRef"
      class="chart-viewport"
      @wheel.prevent="onWheel"
      @mousedown="onMouseDown"
      @mousemove="onMouseMove"
      @mouseup="onMouseUp"
      @mouseleave="onMouseUp"
    >
      <div v-if="!hasData" class="chart-empty">{{ emptyReason || '请先打开数据库' }}</div>
      <div v-else class="dx-world" :style="worldStyle">
        <svg class="dx-lines" :width="worldW" :height="worldH" aria-hidden="true">
          <path v-for="(l, i) in lines" :key="'e' + i" :d="l.d" class="dx-edge" />
          <circle v-for="(d, i) in dots" :key="'c' + i" :cx="d.x" :cy="d.y" r="1.6" class="dx-dot" />
        </svg>
        <!-- 世代签（行首横签，同引擎挂轴） -->
        <div v-for="t in tags" :key="t.g" class="dx-tag" :style="{ top: t.y + 'px' }">
          <span>{{ t.label }}</span>
        </div>
        <div
          v-for="n in pearls"
          :key="n.id"
          class="dx-group"
          :style="{ left: n.x + 'px', top: n.y + 'px' }"
          @mouseenter="hoverId = n.id"
          @mouseleave="hoverId = null"
          @click="openCard(n.id)"
        >
          <div class="dx-pearl" :class="{ 'is-root': n.isRoot, 'is-hover': hoverId === n.id }" :title="n.note">
            <div class="dx-n">{{ n.name }}</div>
            <div v-if="n.shang" class="dx-shang">殇</div>
            <div v-if="n.ji" class="dx-ji">{{ n.ji }}</div>
          </div>
          <!-- 配偶珠：挂夫珠正下方居中，串在垂线上（引擎挂轴垂珠正统） -->
          <div
            v-for="(sp, i) in n.sps"
            :key="i"
            class="dx-pearl is-sp"
            :style="{ left: sp.dx + 'px', top: sp.dy + 'px' }"
            @mouseenter="hoverId = sp.id"
            @mouseleave="hoverId = null"
            @click.stop="openCard(sp.id)"
          >
            <div class="dx-n">{{ sp.name }}</div>
          </div>
        </div>
      </div>

      <!-- 人员信息卡：固定在画布右侧，完整基本信息 + 行传（bioText 由适配层拼好）
           阻止 wheel/mousedown 冒泡，避免画布缩放与拖拽接管卡片内滚动和点击 -->
      <aside v-if="cardMeta" class="dx-card" @wheel.stop @mousedown.stop>
        <header class="dx-card-head">
          <h4 class="dx-card-name">{{ cardMeta.name }}</h4>
          <span v-if="cardMeta.z || cardMeta.hao" class="dx-card-z">
            <template v-if="cardMeta.z">字{{ cardMeta.z }}</template>
            <template v-if="cardMeta.z && cardMeta.hao"> · </template>
            <template v-if="cardMeta.hao">号{{ cardMeta.hao }}</template>
          </span>
          <button class="dx-card-close" type="button" aria-label="关闭" @click="cardId = null">×</button>
        </header>

        <div class="dx-card-scroll">
          <dl class="dx-card-facts">
            <div v-if="cardMeta.hui" class="dx-card-row"><dt>名讳</dt><dd>{{ cardMeta.hui }}</dd></div>
            <div class="dx-card-row"><dt>排行</dt><dd>{{ cardMeta.label || '—' }}</dd></div>
            <div v-if="cardMeta.gen" class="dx-card-row"><dt>世代</dt><dd>第 {{ cardMeta.gen }} 世</dd></div>
            <div v-if="cardMeta.father || cardMeta.mother" class="dx-card-row">
              <dt>父母</dt>
              <dd>{{ [cardMeta.father, cardMeta.mother].filter(Boolean).join(' · ') || '—' }}</dd>
            </div>
            <div v-if="cardMeta.spouses.length" class="dx-card-row">
              <dt>配偶</dt><dd>{{ cardMeta.spouses.join('、') }}</dd>
            </div>
            <div v-if="cardMeta.children.length" class="dx-card-row">
              <dt>子女</dt><dd>{{ cardMeta.children.join('、') }}</dd>
            </div>
            <div v-if="cardMeta.born || cardMeta.died" class="dx-card-row">
              <dt>生卒</dt><dd>{{ cardMeta.born || '?' }} ～ {{ cardMeta.died || '?' }}</dd>
            </div>
            <div v-if="cardMeta.burial" class="dx-card-row"><dt>葬地</dt><dd>{{ cardMeta.burial }}</dd></div>
            <div v-if="cardMeta.shang" class="dx-card-row"><dt>殇</dt><dd>早殇未撰传文</dd></div>
            <div v-if="cardMeta.note" class="dx-card-row"><dt>注记</dt><dd>{{ cardMeta.note }}</dd></div>
          </dl>

          <section v-if="cardMeta.bioText" class="dx-card-bio">
            <h5 class="dx-bio-title">行传</h5>
            <p class="dx-bio-text">{{ cardMeta.bioText }}</p>
          </section>
        </div>

        <footer class="dx-card-foot">
          <el-button size="small" type="primary" @click="gotoPerson">在族谱中查看</el-button>
        </footer>
      </aside>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, inject, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Minus, FolderOpened, Refresh } from '@element-plus/icons-vue'
import { GenealogyDB } from '../utils/db'
import { engineDataFromDb } from '../utils/engineAdapter'

const emit = defineEmits(['open-db', 'refresh'])

/* ============ 吊线图：数据口径复用 engineAdapter（零漂移），版式对齐引擎挂轴（diaoxian.js dxLayoutHang） ============
 * - 珠面：名（竖排）+ 字 + 殇括注 + 出继/兼祧朱色侧签（虚线退役，古法注记统一）
 * - 配偶珠挂夫珠正下方居中、竖向堆叠（SPGAP=4），不占横向 tidy 宽度，占世代向高度（genH）
 * - 连线（垂珠式竖向）：父底中出线 → 行距中点横串 → 子顶中入线；出入线墨点；线层在珠下层
 * - 同代珠顶对齐（行内居中会让有配偶珠的人被抬升，引擎 TA 17:45 口径）
 * - 行首世代签列（TAG_W=64）让位 */

const viewportRef = ref(null)
const hasData = ref(false)
const emptyReason = ref('')
const pearls = ref([])
const lines = ref([])
const dots = ref([])
const tags = ref([])
const worldW = ref(0)
const worldH = ref(0)

const scale = ref(1)
const tx = ref(0)
const ty = ref(0)

/* 世界变换：fit/缩放/拖拽都改 scale/tx/ty，经此绑定生效（transform-origin 必须左上，fit 公式按左上推导） */
const worldStyle = computed(() => ({
  transform: `translate(${tx.value}px, ${ty.value}px) scale(${scale.value})`,
  transformOrigin: '0 0'
}))

/* 交互状态：hover 高亮父子线；点击珠（含配偶珠）弹人员卡 */
const hoverId = ref(null)
const cardId = ref(null)
const chartTree = ref(null)
/* 右侧人员卡：基本字段用引擎数据（口径与珠面一致），名讳/号/亲属姓名从原始记录补读。
 * 行传直接取 bioText（engineAdapter 已按乙·时序顺叙拼好），此处不重拼。 */
const cardMeta = computed(() => {
  const t = chartTree.value
  if (!t || !cardId.value || !t.people[cardId.value]) return null
  const p = t.people[cardId.value]
  const raw = GenealogyDB.getPerson(cardId.value) || {}
  const nameOf = id => (id && t.people[id] && t.people[id].name) || ''
  return {
    name: p.name || '',
    hui: raw.hui || '',
    z: p.z || '',
    hao: raw.hao || '',
    label: p.label || '',
    gen: p.gen || '',
    born: p.born || '',
    died: p.died || '',
    burial: p.burial || '',
    note: p.note || '',
    shang: t.shangSet.has(cardId.value),
    bioText: (p.bioText || '').trim(),
    father: nameOf(p.fu),
    mother: nameOf(p.mu),
    spouses: (p.pei || []).map(nameOf).filter(Boolean),
    children: (p.zi || []).map(nameOf).filter(Boolean)
  }
})
const { actions } = inject('store')
const router = useRouter()

function openCard(id) {
  if (dragMoved) return
  cardId.value = id
}

function gotoPerson() {
  const p = GenealogyDB.getPerson(cardId.value)
  if (p) {
    actions.setSelectedPerson(p)
    router.push('/management')
    cardId.value = null
  }
}

const GAP_X = 22        /* 兄弟叶距（横向，引擎 GAP_X） */
const ROWGAP = 34       /* 世代行距（纵向，引擎 ROWGAP） */
const ROOTGAP = 48      /* 多根横向间距 */
const SPGAP = 8         /* 主珠与配偶珠 / 配偶珠间距 */
const TAG_W = 64        /* 行首世代签列宽 */
const TAG_GAP = 8
const INSET = TAG_W + TAG_GAP
const PAD = 24          /* 画布内边距 */

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
}

/* 世代中文数字（一世…五十世） */
function genCN(n) {
  const d = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九']
  if (n <= 0) return String(n) + '世'
  if (n <= 10) return ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][n] + '世'
  if (n < 20) return '十' + (n % 10 ? d[n % 10] : '') + '世'
  return d[Math.floor(n / 10)] + '十' + (n % 10 ? d[n % 10] : '') + '世'
}

/* ---- 数据建树（engineAdapter 输出） ---- */
function buildTree() {
  const { people, order } = engineDataFromDb(GenealogyDB.getDb(), { includeDaughters: true })
  /* 殇标记：engineAdapter 不加输出字段（validate 契约），此处从库中补读 */
  const shangSet = new Set()
  try {
    GenealogyDB.getAllPersons().forEach(p => { if (p.shang) shangSet.add(p.id) })
  } catch (e) { /* 殇标记读取失败不影响渲染 */ }
  const isSp = id => {
    const l = people[id] && people[id].label
    return l === '配' || (typeof l === 'string' && l.endsWith('配')) || ['侧室', '副室', '妾'].includes(l)
  }
  const childrenMap = {}
  Object.keys(people).forEach(id => {
    (people[id].zi || []).forEach(c => {
      if (people[c]) (childrenMap[id] = childrenMap[id] || []).push(c)
    })
  })
  /* 根：无父且非配偶（同引擎 dxRoot 口径，支持多根并列） */
  const roots = order.filter(id => !people[id].fu && !isSp(id) && people[id].name)
  return { people, order, childrenMap, roots, shangSet, isSp }
}

/* ---- 珠尺寸实测（隐藏 probe，照引擎 dxCollect：固定宽容器 + 珠真实样式环境） ----
 * 注意：珠体样式必须为全局（非 scoped），否则 probe 内动态 DOM 无 data-v 属性、
 * 量出的是无样式尺寸，与真实渲染尺寸不符导致珠重叠 */
function measure(tree, orderIds) {
  const { people, shangSet } = tree
  const mb = document.createElement('div')
  mb.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden;pointer-events:none;'
  mb.innerHTML = '<div class="dx-frame" style="position:static;width:1200px;height:900px"></div>'
  const probe = mb.firstElementChild
  const els = {}
  orderIds.forEach(id => {
    const p = people[id]
    const el = document.createElement('div')
    el.className = 'dx-pearl'
    /* 出继/兼祧朱签为 absolute 侧挂，不进探针（引擎同律：几何零变化） */
    el.innerHTML = `<div class="dx-n">${escapeHtml(p.name || '')}</div>` +
      (shangSet.has(id) ? '<div class="dx-shang">殇</div>' : '')
    probe.appendChild(el)
    els[id] = el
  })
  const spEls = {}
  orderIds.forEach(id => {
    const sps = (people[id].pei || []).filter(x => people[x])
    spEls[id] = sps.map(x => {
      const el = document.createElement('div')
      el.className = 'dx-pearl is-sp'
      el.innerHTML = `<div class="dx-n">${escapeHtml(people[x].name || '')}</div>`
      probe.appendChild(el)
      return { el, name: people[x].name || '', id: x }
    })
  })
  document.body.appendChild(mb)
  const size = {}
  orderIds.forEach(id => {
    const r = els[id].getBoundingClientRect()
    const mainW = Math.ceil(r.width)
    const mainH = Math.ceil(r.height)
    const hs = []
    const ws = []
    spEls[id].forEach(item => {
      const sr = item.el.getBoundingClientRect()
      ws.push(Math.ceil(sr.width))
      hs.push(Math.ceil(sr.height))
    })
    const spW = ws.length ? Math.max(...ws) : 0
    /* 配偶珠（前端拍板口径）：挂主珠右侧横排、虚线框，占横向 tidy 宽度（不与兄弟珠冲突） */
    let dx = mainW + SPGAP
    const sps = []
    spEls[id].forEach((item, i) => {
      sps.push({ id: item.id, name: item.name, dx, dy: Math.max(0, Math.floor((mainH - hs[i]) / 2)) })
      dx += ws[i] + SPGAP
    })
    const groupW = dx > mainW ? dx - SPGAP : mainW
    size[id] = {
      mainW, mainH,
      spW,
      groupW,
      groupH: Math.max(mainH, spW ? Math.max(...hs) : 0),
      sps
    }
  })
  mb.remove()
  return size
}

/* ---- 布局：纵向世代行 + 横向 tidy（挂轴图式：始祖在上、后代向下、兄弟横排、同代顶对齐） ---- */
function layout(tree) {
  const { people, order, childrenMap, roots } = tree
  const pearlsOut = []
  const linesOut = []
  const dotsOut = []
  const visited = {}

  const orderIds = []
  roots.forEach(r => {
    (function dfs(id) {
      if (visited[id]) return
      visited[id] = true
      orderIds.push(id)
      ;(childrenMap[id] || []).forEach(dfs)
    })(r)  /* roots 是 id 数组 */
  })
  if (!orderIds.length) return { pearlsOut, linesOut, dotsOut, tags: [], worldW: 0, worldH: 0, count: 0 }

  const size = measure(tree, orderIds)

  /* 世代行：行高 = 行内最高珠组（主珠/配偶珠取大者）；同代珠顶对齐 */
  const minGen = orderIds.reduce((m, id) => Math.min(m, +people[id].gen || 1), Infinity)
  const rowMaxH = {}
  const rowMaxPearlH = {}
  orderIds.forEach(id => {
    const g = (+people[id].gen || 1) - minGen
    rowMaxH[g] = Math.max(rowMaxH[g] || 0, size[id].groupH)
    rowMaxPearlH[g] = Math.max(rowMaxPearlH[g] || 0, size[id].mainH)
  })
  const rowY = {}
  let ry = 0
  const maxRow = Math.max(...Object.keys(rowMaxH).map(Number))
  for (let g = 0; g <= maxRow; g++) {
    rowY[g] = ry
    ry += (rowMaxH[g] || 0) + ROWGAP
  }

  /* 横向 tidy 递推（宽度用珠组宽，配偶侧挂计入——不与兄弟珠冲突）：主珠水平居中于子跨 */
  let cursorX = INSET
  const pos = {}
  let maxY = 0
  let maxRight = INSET

  roots.forEach(root => {
    const place = (id, gen) => {
      const kids = childrenMap[id] || []
      const s = size[id]
      const enterX = cursorX
      let left = null
      let right = null
      let lastW = 0
      kids.forEach(c => {
        const cx = place(c, gen + 1)
        if (left === null || cx < left) left = cx
        right = cx
        lastW = size[c].groupW
      })
      let x0
      if (!kids.length) {
        x0 = enterX
        cursorX = enterX + s.groupW + GAP_X
      } else {
        const kidsSubW = right + lastW - left
        x0 = left + (kidsSubW - s.mainW) / 2
        if (x0 < enterX) x0 = enterX
        cursorX = Math.max(right + lastW + GAP_X, x0 + s.groupW + GAP_X)
      }
      const y = rowY[gen]
      pos[id] = { x: x0, y }
      maxY = Math.max(maxY, y + s.groupH)
      maxRight = Math.max(maxRight, x0 + s.groupW)
      return x0
    }
    place(root, (+people[root].gen || 1) - minGen)
    cursorX += ROOTGAP
  })

  /* 连线（垂珠式竖向，引擎 dxLayoutHang 口径）：父底中出线→行距中点横串→子顶中入线；出入线墨点 */
  const bxOf = id => pos[id].x + size[id].mainW / 2
  orderIds.forEach(id => {
    const p = byMeta(tree, id)
    const s = size[id]
    pearlsOut.push({
      id,
      x: pos[id].x,
      y: pos[id].y,
      name: p.name || '',
      z: p.z || '',
      shang: tree.shangSet.has(id),
      ji: (p.bf ? '出继' : '') + (p.jt ? '兼祧' : ''),
      note: p.note || '',
      label: p.label || '',
      gen: p.gen || '',
      born: p.born || '',
      died: p.died || '',
      isRoot: roots.indexOf(id) !== -1,
      mainW: s.mainW,
      mainH: s.mainH,
      sps: s.sps
    })
    const zs = childrenMap[id] || []
    if (!zs.length) return
    const kidGen = (+people[zs[0]].gen || 1) - minGen
    const mid = rowY[kidGen] - ROWGAP / 2
    const bx = bxOf(id)
    linesOut.push({ d: `M ${bx} ${pos[id].y + s.mainH} V ${mid}` })
    dotsOut.push({ x: bx, y: pos[id].y + s.mainH })
    const xs = zs.map(bxOf).sort((a, b) => a - b)
    if (xs.length > 1) linesOut.push({ d: `M ${xs[0]} ${mid} H ${xs[xs.length - 1]}` })
    zs.forEach(c => {
      linesOut.push({ d: `M ${bxOf(c)} ${mid} V ${pos[c].y}` })
      dotsOut.push({ x: bxOf(c), y: pos[c].y })
    })
  })

  /* 行首世代签 */
  const tagsOut = []
  for (let g = 0; g <= maxRow; g++) {
    tagsOut.push({ g, y: rowY[g] + rowMaxPearlH[g] / 2, label: genCN(g + minGen) })
  }

  return {
    pearlsOut,
    linesOut,
    dotsOut,
    tags: tagsOut,
    worldW: maxRight + PAD,
    worldH: maxY + PAD,
    count: orderIds.length
  }
}

function byMeta(tree, id) {
  return tree.people[id] || {}
}

/* ---- 加载渲染 ---- */
async function renderChart() {
  try {
    await renderChartInner()
  } catch (e) {
    console.error('[吊线图] 渲染失败:', e)
    emptyReason.value = '渲染失败：' + (e && e.message ? e.message : String(e))
    hasData.value = false
  }
}

async function renderChartInner() {
  let tree = null
  try {
    tree = buildTree()
  } catch (e) {
    console.error('[吊线图] 数据构建失败:', e)
    emptyReason.value = '数据构建失败：' + (e && e.message ? e.message : String(e))
    hasData.value = false
    return
  }
  if (!tree.roots.length) {
    console.warn('[吊线图] 无可用根节点。people 数:', Object.keys(tree.people).length, 'order 数:', tree.order.length)
    emptyReason.value = '当前库中暂无男丁世系'
    hasData.value = false
    pearls.value = []
    lines.value = []
    dots.value = []
    tags.value = []
    return
  }
  const { pearlsOut, linesOut, dotsOut, tags: tagsOut, worldW: w, worldH: h, count } = layout(tree)
  chartTree.value = tree
  pearls.value = pearlsOut
  lines.value = linesOut
  dots.value = dotsOut
  tags.value = tagsOut
  worldW.value = w
  worldH.value = h
  hasData.value = count > 0
  await nextTick()
  fitView()
  /* 字体加载/布局稳定后二次校准居中 */
  requestAnimationFrame(() => fitView())
}

/* ---- 视图交互：wheel 缩放（围绕指针）+ 拖拽平移 ---- */
function onWheel(e) {
  const rect = viewportRef.value.getBoundingClientRect()
  const mx = e.clientX - rect.left
  const my = e.clientY - rect.top
  const k = e.deltaY < 0 ? 1.1 : 0.9
  applyZoom(k, mx, my)
}

function applyZoom(k, mx, my) {
  const s0 = scale.value
  const s1 = Math.min(3, Math.max(0.15, s0 * k))
  if (s1 === s0) return
  tx.value = mx - ((mx - tx.value) * s1) / s0
  ty.value = my - ((my - ty.value) * s1) / s0
  scale.value = s1
}

function zoomIn() {
  const rect = viewportRef.value.getBoundingClientRect()
  applyZoom(1.15, rect.width / 2, rect.height / 2)
}

function zoomOut() {
  const rect = viewportRef.value.getBoundingClientRect()
  applyZoom(0.87, rect.width / 2, rect.height / 2)
}

function fitView() {
  if (!viewportRef.value || !hasData.value) return
  const rect = viewportRef.value.getBoundingClientRect()
  /* 四周呼吸空间：上下留白 ≥ VIEW_PAD，树主体水平垂直双居中 */
  const VIEW_PAD = 56
  const availW = Math.max(120, rect.width - VIEW_PAD * 2)
  const availH = Math.max(120, rect.height - VIEW_PAD * 2)
  const s = Math.min(availW / worldW.value, availH / worldH.value, 1)
  scale.value = Math.max(0.15, s)
  tx.value = (rect.width - worldW.value * scale.value) / 2
  ty.value = (rect.height - worldH.value * scale.value) / 2
}

let dragging = false
let dragMoved = false
let startX = 0
let startY = 0
let startTx = 0
let startTy = 0

function onMouseDown(e) {
  dragging = true
  dragMoved = false
  startX = e.clientX
  startY = e.clientY
  startTx = tx.value
  startTy = ty.value
}

function onMouseMove(e) {
  if (!dragging) return
  if (Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY) > 3) dragMoved = true
  tx.value = startTx + (e.clientX - startX)
  ty.value = startTy + (e.clientY - startY)
}

function onMouseUp() {
  dragging = false
}

/* 库更换/数据更新后由父组件调用 reload()（组件随 dbLoaded 重挂时 onMounted 自会渲染） */
onMounted(() => {
  renderChart()
})

defineExpose({ reload: renderChart })
</script>

<style scoped>
/* 吊线图配色对齐排版引擎（ZPPaiBan base.css 纸色系） */
.family-chart {
  --dx-paper: #f7f1e1;
  --dx-paper2: #efe6cf;
  --dx-ink: #2a2118;
  --dx-rule: rgba(42, 33, 24, 0.85);
  --dx-line: rgba(42, 33, 24, 0.55);
  --dx-zhu: #a63a2b;
  background: var(--color-surface-glass);
  border-radius: 8px;
  padding: var(--space-4);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  height: 100%;
  display: flex;
  flex-direction: column;
  margin-top: var(--space-3);
}

.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-3);
}

.section-title {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-neutral-900);
}

.chart-controls {
  display: flex;
  gap: var(--space-1);
}

.chart-controls .el-button {
  margin-left: 0 !important;
  margin-right: 0 !important;
}

.chart-viewport {
  flex: 1;
  min-height: 500px;
  border: 1px solid var(--dx-rule);
  border-radius: 6px;
  overflow: hidden;
  position: relative;
  background: var(--dx-paper);
  cursor: grab;
}

.chart-viewport:active {
  cursor: grabbing;
}

.chart-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-neutral-500);
  font-size: var(--text-base);
}
</style>

<!-- 珠体样式必须全局（非 scoped）：measure 探针在组件 DOM 外动态建珠，
     scoped 属性选择器不命中会量出无样式尺寸（与真实渲染不符导致重叠） -->
<style>
.dx-world {
  position: absolute;
  left: 0;
  top: 0;
}

.dx-lines {
  position: absolute;
  left: 0;
  top: 0;
  overflow: visible;
}

.dx-edge {
  fill: none;
  stroke: var(--dx-line);
  stroke-width: 1;
  stroke-linecap: round;
}

.dx-dot {
  fill: var(--dx-line);
}

/* 行首世代签（同引擎挂轴） */
.dx-tag {
  position: absolute;
  left: var(--space-2);
  width: 56px;
  transform: translateY(-50%);
  text-align: center;
}

.dx-tag span {
  display: block;
  border: 1px solid var(--dx-rule);
  background: var(--dx-paper2);
  color: var(--dx-ink);
  font-size: var(--text-xs);
  font-family: 'Noto Serif SC', 'Source Han Serif SC', 'SimSun', serif;
  padding: var(--space-1) 0;
}

.dx-group {
  position: absolute;
}

.dx-pearl {
  position: absolute;
  display: inline-flex;
  flex-direction: row;
  align-items: stretch;
  gap: var(--space-1);
  padding: var(--space-2);
  background: var(--dx-paper);
  border: 1px solid var(--dx-rule);
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.12s ease;
}

.dx-pearl.is-root {
  border-color: var(--color-primary);
  border-width: 2px;
}

.dx-pearl.is-hover {
  background: var(--dx-paper2);
  border-color: var(--color-primary);
  border-width: 2px;
}

.dx-pearl.is-sp {
  border-style: dashed;
  cursor: pointer;
}

.dx-n {
  writing-mode: vertical-rl;
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--dx-ink);
  line-height: 1.25;
  font-family: 'Noto Serif SC', 'Source Han Serif SC', 'SimSun', serif;
}

.dx-shang {
  writing-mode: vertical-rl;
  font-size: var(--text-xs);
  color: rgba(42, 33, 24, 0.45);
  line-height: 1.25;
  align-self: center;
}

/* 出继/兼祧朱色侧签（absolute 侧挂珠缘，不占珠内空间） */
.dx-ji {
  position: absolute;
  right: -11px;
  top: 50%;
  transform: translateY(-50%);
  writing-mode: vertical-rl;
  font-size: var(--text-xs);
  color: var(--dx-zhu);
  border: 1px solid rgba(166, 58, 43, 0.5);
  background: var(--dx-paper2);
  padding: var(--space-1) 1px;
  line-height: 1;
  border-radius: 2px;
}

/* 人员信息卡：固定画布右侧，完整基本信息 + 行传，内容多时卡内滚动 */
.dx-card {
  position: absolute;
  top: var(--space-3);
  right: var(--space-3);
  bottom: var(--space-3);
  width: 320px;
  max-width: calc(100% - var(--space-6));
  display: flex;
  flex-direction: column;
  background: var(--color-surface-glass);
  border: 1px solid var(--color-neutral-300);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  z-index: 10;
}

.dx-card-head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-2);
  padding: var(--space-3) var(--space-3) var(--space-2);
  border-bottom: 1px solid var(--color-neutral-200);
}

.dx-card-name {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-neutral-900);
  font-family: 'Noto Serif SC', 'Source Han Serif SC', 'SimSun', serif;
}

.dx-card-z {
  font-size: var(--text-xs);
  color: var(--color-neutral-500);
}

.dx-card-close {
  margin-left: auto;
  border: none;
  background: none;
  font-size: var(--text-lg);
  color: var(--color-neutral-400);
  cursor: pointer;
  padding: 0;
  line-height: 1;
}

.dx-card-close:hover {
  color: var(--color-neutral-700);
}

.dx-card-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: var(--space-3);
}

.dx-card-facts {
  margin: 0 0 var(--space-3);
}

.dx-card-row {
  display: flex;
  gap: var(--space-2);
  margin-bottom: var(--space-1);
  font-size: var(--text-sm);
  line-height: 1.5;
}

.dx-card-row dt {
  flex: 0 0 40px;
  color: var(--color-neutral-500);
}

.dx-card-row dd {
  margin: 0;
  color: var(--color-neutral-800);
  word-break: break-word;
}

.dx-card-bio {
  border-top: 1px solid var(--color-neutral-200);
  padding-top: var(--space-3);
}

.dx-bio-title {
  margin: 0 0 var(--space-2);
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-primary);
}

.dx-bio-text {
  margin: 0;
  font-size: var(--text-sm);
  line-height: 1.9;
  color: var(--color-neutral-800);
  text-align: justify;
  word-break: break-word;
  white-space: pre-wrap;
}

.dx-card-foot {
  padding: var(--space-2) var(--space-3);
  border-top: 1px solid var(--color-neutral-200);
}

.dx-card-foot .el-button {
  margin-left: 0 !important;
}
</style>
