<template>
  <div class="statistics-page">
    <el-empty v-if="!dbLoaded" description="请先打开数据库" :image-size="200">
      <el-button type="primary" @click="handleOpenDb">打开数据库</el-button>
    </el-empty>

    <template v-else>
      <el-row :gutter="20" class="stats-row">
        <el-col :xs="24" :sm="12" :md="6">
          <el-card shadow="hover" class="stat-card">
            <div class="stat-content-center">
              <div class="stat-number">{{ stats.totalPersons }}</div>
              <div class="stat-label">总人数</div>
            </div>
          </el-card>
        </el-col>
        <el-col :xs="24" :sm="12" :md="6">
          <el-card shadow="hover" class="stat-card">
            <div class="stat-content-center">
              <div class="stat-number">{{ stats.maxGeneration }}</div>
              <div class="stat-label">总世代数</div>
            </div>
          </el-card>
        </el-col>
        <el-col :xs="24" :sm="12" :md="6">
          <el-card shadow="hover" class="stat-card">
            <div class="stat-content-center">
              <div class="stat-number">{{ stats.livingCount }}</div>
              <div class="stat-label">在世人数</div>
              <div class="stat-sub">已故 {{ stats.deceasedCount }} · 未填 {{ stats.unknownCount }}</div>
            </div>
          </el-card>
        </el-col>
        <el-col :xs="24" :sm="12" :md="6">
          <el-card shadow="hover" class="stat-card">
            <div class="stat-content-center">
              <div class="stat-number">{{ stats.marriageCount }}</div>
              <div class="stat-label">婚姻记录</div>
            </div>
          </el-card>
        </el-col>
      </el-row>

      <el-row :gutter="20" class="chart-row">
        <el-col :span="24">
          <el-card shadow="hover" class="chart-card">
            <template #header>
              <div class="chart-header">
                <span>人数趋势</span>
                <div class="chart-controls">
                  <el-radio-group v-model="trendMode" size="small" @change="refreshTrend">
                    <el-radio-button value="all">全部代数</el-radio-button>
                    <el-radio-button value="first">前 N 代</el-radio-button>
                    <el-radio-button value="recent">近 N 代</el-radio-button>
                    <el-radio-button value="range">自定义</el-radio-button>
                  </el-radio-group>
                  <el-input-number v-if="trendMode === 'first' || trendMode === 'recent'"
                    v-model="trendCount" :min="1" :max="Math.max(1, stats.maxGeneration)" size="small"
                    controls-position="right" style="width: 110px" @change="refreshTrend" />
                  <template v-if="trendMode === 'range'">
                    <el-select v-model="trendStart" size="small" style="width: 100px" @change="refreshTrend">
                      <el-option v-for="g in genOptions" :key="g" :label="'第' + g + '代'" :value="g" />
                    </el-select>
                    <span class="ctrl-sep">至</span>
                    <el-select v-model="trendEnd" size="small" style="width: 100px" @change="refreshTrend">
                      <el-option v-for="g in genOptions" :key="g" :label="'第' + g + '代'" :value="g" />
                    </el-select>
                  </template>
                  <el-divider direction="vertical" />
                  <el-checkbox-group v-model="trendMetrics" size="small" @change="renderTrend">
                    <el-checkbox-button value="total">总人数</el-checkbox-button>
                    <el-checkbox-button value="male">男</el-checkbox-button>
                    <el-checkbox-button value="female">女</el-checkbox-button>
                    <el-checkbox-button value="living">在世</el-checkbox-button>
                  </el-checkbox-group>
                  <el-divider direction="vertical" />
                  <el-radio-group v-model="trendType" size="small" @change="renderTrend">
                    <el-radio-button value="line">折线</el-radio-button>
                    <el-radio-button value="bar">柱状</el-radio-button>
                  </el-radio-group>
                </div>
              </div>
            </template>
            <div ref="trendRef" class="trend-chart"></div>
            <div class="chart-tip">点击图中的代数可查看该代人员明细</div>
          </el-card>
        </el-col>
      </el-row>

      <el-row :gutter="20" class="chart-row">
        <el-col :xs="24" :md="12">
          <el-card shadow="hover" class="chart-card">
            <template #header><div class="chart-header"><span>字辈分布</span><span class="chart-note">已录 {{ zibeiData.length }} 个字辈</span></div></template>
            <div ref="zibeiRef" class="mini-chart"></div>
          </el-card>
        </el-col>
        <el-col :xs="24" :md="12">
          <el-card shadow="hover" class="chart-card">
            <template #header><div class="chart-header"><span>代际性别结构</span><span class="chart-note">左男 · 右女</span></div></template>
            <div ref="pyramidRef" class="mini-chart"></div>
          </el-card>
        </el-col>
      </el-row>

      <div class="completeness-bar" @click="openMissingDialog('')">
        <span class="completeness-icon">i</span>
        <span class="completeness-text">数据完整度：以下字段填写较少，统计图可能无法完整呈现。点击字段查看待补录人员。</span>
        <div class="completeness-tags">
          <span v-for="f in lowFields" :key="f.key" class="completeness-tag" @click.stop="openMissingDialog(f.key)">
            {{ f.label }} {{ f.percent }}%
          </span>
        </div>
      </div>
    </template>

    <el-dialog v-model="drillVisible" :title="'第 ' + drillGeneration + ' 代人员（' + drillPersons.length + ' 人）'" width="560px">
      <el-table :data="drillPersons" size="small" max-height="420">
        <el-table-column prop="name" label="谱名" min-width="100" />
        <el-table-column prop="hui" label="名讳" min-width="90" />
        <el-table-column label="性别" width="70">
          <template #default="{ row }">{{ row.gender === 'M' ? '男' : '女' }}</template>
        </el-table-column>
        <el-table-column label="在世状态" width="100">
          <template #default="{ row }">{{ row.life_status || '未填' }}</template>
        </el-table-column>
        <el-table-column prop="birth_date" label="出生" min-width="100" />
      </el-table>
    </el-dialog>

    <el-dialog v-model="missingVisible" :title="missingLabel + ' · 待补录人员（' + missingPersons.length + ' 人）'" width="560px">
      <el-table :data="missingPersons" size="small" max-height="420">
        <el-table-column prop="name" label="谱名" min-width="120" />
        <el-table-column label="性别" width="70">
          <template #default="{ row }">{{ row.gender === 'M' ? '男' : '女' }}</template>
        </el-table-column>
        <el-table-column label="代数" width="80">
          <template #default="{ row }">第{{ row.generation }}代</template>
        </el-table-column>
      </el-table>
      <template #footer>
        <span class="dialog-footnote">请到「人员管理」中编辑对应人员的「{{ missingLabel }}」字段</span>
        <el-button @click="missingVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch, inject, computed, nextTick } from 'vue'
import * as echarts from 'echarts'
import { GenealogyDB } from '../utils/db'
import { ElMessage } from 'element-plus'

const { state, actions } = inject('store')
const dbLoaded = computed(() => state.dbLoaded)

const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
const palette = {
  male: cssVar('--chart-male') || '#3e6b5c',
  female: cssVar('--chart-female') || '#c49464',
  total: cssVar('--color-primary') || '#3e6b5c',
  living: cssVar('--chart-living') || '#5b8ff9',
  grid: cssVar('--chart-grid') || '#ebe5d9',
  axis: cssVar('--chart-axis') || '#6b7280'
}

const stats = ref({
  totalPersons: 0, maleCount: 0, femaleCount: 0, maxGeneration: 0, marriageCount: 0,
  livingCount: 0, deceasedCount: 0, unknownCount: 0, livingMaleCount: 0, livingFemaleCount: 0
})
const genOptions = computed(() => Array.from({ length: Math.max(1, stats.value.maxGeneration) }, (_, i) => i + 1))

const trendMode = ref('all')
const trendCount = ref(10)
const trendStart = ref(1)
const trendEnd = ref(1)
const trendMetrics = ref(['total'])
const trendType = ref('line')
const generationData = ref([])
const zibeiData = ref([])
const pyramidData = ref([])
const completeness = ref([])
const lowFields = computed(() => completeness.value.filter(f => f.percent < 60).slice(0, 6))

const trendRef = ref(null)
const zibeiRef = ref(null)
const pyramidRef = ref(null)
const charts = {}

const drillVisible = ref(false)
const drillGeneration = ref(1)
const drillPersons = ref([])
const missingVisible = ref(false)
const missingField = ref('')
const missingLabel = ref('')
const missingPersons = ref([])

const metricName = { total: '总人数', male: '男', female: '女', living: '在世' }
const metricColor = { total: palette.total, male: palette.male, female: palette.female, living: palette.living }

const loadStats = () => {
  if (!dbLoaded.value) return
  stats.value = GenealogyDB.getStats()
  trendEnd.value = Math.max(1, stats.value.maxGeneration)
  trendStart.value = 1
  zibeiData.value = GenealogyDB.getZibeiDistribution()
  completeness.value = GenealogyDB.getDataCompleteness()
  refreshTrend()
  nextTick(() => {
    renderZibei()
    renderPyramid()
  })
}

const refreshTrend = () => {
  if (!dbLoaded.value) return
  generationData.value = GenealogyDB.getGenerationStats({
    mode: trendMode.value,
    count: trendCount.value,
    startGen: trendStart.value,
    endGen: trendEnd.value
  })
  pyramidData.value = GenealogyDB.getGenerationStats({ mode: 'all' })
  nextTick(() => {
    renderTrend()
    renderPyramid()
  })
}

const ensureChart = (key, el) => {
  if (!el) return null
  if (charts[key]) charts[key].dispose()
  charts[key] = echarts.init(el)
  return charts[key]
}

const renderTrend = () => {
  const chart = ensureChart('trend', trendRef.value)
  if (!chart) return
  const data = generationData.value
  const metrics = trendMetrics.value.length ? trendMetrics.value : ['total']
  const series = metrics.map(m => ({
    name: metricName[m],
    type: trendType.value,
    data: data.map(d => d[m]),
    smooth: trendType.value === 'line',
    symbol: 'circle',
    symbolSize: 8,
    lineStyle: { width: 3, color: metricColor[m] },
    itemStyle: { color: metricColor[m], borderWidth: 2, borderColor: '#fff' },
    barMaxWidth: 26,
    areaStyle: trendType.value === 'line' && metrics.length === 1
      ? { color: metricColor[m], opacity: 0.12 }
      : undefined
  }))
  chart.setOption({
    tooltip: { trigger: 'axis', formatter: (params) => {
      const gen = data[params[0].dataIndex]?.generation
      const lines = params.map(p => `${p.marker}${p.seriesName}: ${p.value}人`)
      return `第${gen}代<br/>${lines.join('<br/>')}`
    } },
    legend: { data: metrics.map(m => metricName[m]), top: 0, textStyle: { color: palette.axis } },
    grid: { top: 40, right: 24, bottom: 30, left: 50 },
    xAxis: {
      type: 'category',
      data: data.map(d => `第${d.generation}代`),
      axisLabel: { color: palette.axis },
      axisLine: { lineStyle: { color: palette.grid } }
    },
    yAxis: {
      type: 'value', minInterval: 1,
      axisLabel: { color: palette.axis },
      splitLine: { lineStyle: { color: palette.grid } }
    },
    series
  }, true)
  chart.off('click')
  chart.on('click', (params) => {
    const d = data[params.dataIndex]
    if (!d) return
    drillGeneration.value = d.generation
    drillPersons.value = GenealogyDB.getPersonsByGeneration(d.generation)
    drillVisible.value = true
  })
}

const renderZibei = () => {
  const chart = ensureChart('zibei', zibeiRef.value)
  if (!chart) return
  const data = [...zibeiData.value].reverse()
  chart.setOption({
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}: {c}人' },
    grid: { top: 10, right: 30, bottom: 20, left: 50 },
    xAxis: { type: 'value', minInterval: 1, axisLabel: { color: palette.axis }, splitLine: { lineStyle: { color: palette.grid } } },
    yAxis: { type: 'category', data: data.map(d => d.name), axisLabel: { color: palette.axis } },
    series: [{
      type: 'bar', data: data.map(d => d.count), barMaxWidth: 18,
      itemStyle: { color: palette.male, borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: palette.axis }
    }]
  }, true)
}

const renderPyramid = () => {
  const chart = ensureChart('pyramid', pyramidRef.value)
  if (!chart) return
  const data = pyramidData.value
  chart.setOption({
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (params) => {
      const gen = data[params[0].dataIndex]?.generation
      return `第${gen}代<br/>${params.map(p => `${p.marker}${p.seriesName}: ${Math.abs(p.value)}人`).join('<br/>')}`
    } },
    legend: { data: ['男', '女'], top: 0, textStyle: { color: palette.axis } },
    grid: { top: 36, right: 20, bottom: 20, left: 56 },
    xAxis: { type: 'value', axisLabel: { color: palette.axis, formatter: v => Math.abs(v) }, splitLine: { lineStyle: { color: palette.grid } } },
    yAxis: { type: 'category', data: data.map(d => `第${d.generation}代`), axisLabel: { color: palette.axis } },
    series: [
      { name: '男', type: 'bar', stack: 'total', data: data.map(d => -d.male), barMaxWidth: 20, itemStyle: { color: palette.male } },
      { name: '女', type: 'bar', stack: 'total', data: data.map(d => d.female), barMaxWidth: 20, itemStyle: { color: palette.female } }
    ]
  }, true)
}

const openMissingDialog = (field) => {
  const f = completeness.value.find(x => x.key === field)
  missingField.value = field
  const key = field || (lowFields.value[0] || {}).key || 'birth_date'
  missingLabel.value = f ? f.label : (completeness.value.find(x => x.key === key)?.label || '待补录字段')
  missingPersons.value = GenealogyDB.getMissingFieldPersons(key)
  missingVisible.value = true
}

const handleOpenDb = async () => {
  const success = await GenealogyDB.openFile()
  if (success) {
    actions.setDbLoaded(true)
    ElMessage.success('数据库加载成功')
    loadStats()
  }
}

const handleResize = () => Object.values(charts).forEach(c => c && c.resize())

window.addEventListener('resize', handleResize)
watch(() => state.dbLoaded, () => loadStats())
onMounted(() => loadStats())
onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  Object.values(charts).forEach(c => c && c.dispose())
})
</script>

<style scoped>
.statistics-page {
  min-height: calc(100vh - 60px);
  max-width: 1500px;
  margin: 0 auto;
  width: 100%;
  padding: var(--space-3);
}
.stats-row, .chart-row { margin-bottom: 18px; }
.stat-card { text-align: center; border-radius: 2px; transition: box-shadow .3s ease, transform .3s ease; height: 100%; }
.stat-card :deep(.el-card__body) {
  height: 100%; box-sizing: border-box;
  display: flex; align-items: center; justify-content: center;
  padding: 10px 8px;
}
.stat-card:hover { transform: translateY(-2px); box-shadow: 0 4px 8px rgba(74, 58, 38, .08), 0 20px 36px -14px rgba(74, 58, 38, .28); }
.stat-content-center { display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; }
.stat-number { font-size: 34px; font-weight: 700; color: var(--color-primary); line-height: 1.15; }
.stat-label { font-size: 14px; color: var(--color-ink-muted); margin-top: 3px; }
.stat-sub { font-size: 12px; color: var(--color-neutral-500); margin-top: 4px; }
.chart-card { border-radius: 2px; }
.chart-header { font-weight: 600; font-size: 15px; color: var(--color-ink); display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.chart-note { font-size: 12px; font-weight: 400; color: var(--color-neutral-500); }
.chart-controls { margin-left: auto; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ctrl-sep { font-size: 12px; color: var(--color-neutral-500); }
.trend-chart { height: 340px; width: 100%; }
.mini-chart { height: 260px; width: 100%; }
.chart-tip { font-size: 12px; color: var(--color-neutral-500); text-align: right; margin-top: -6px; }
.completeness-bar {
  display: flex; align-items: center; flex-wrap: wrap; gap: 10px;
  background: rgba(196, 148, 100, .1); border: 1px solid rgba(196, 148, 100, .3);
  border-radius: 2px; padding: 12px 16px; cursor: pointer;
}
.completeness-icon {
  width: 18px; height: 18px; border-radius: 50%; border: 1px solid var(--color-ink-muted);
  color: var(--color-ink-muted); display: inline-flex; align-items: center; justify-content: center;
  font-size: 12px; flex-shrink: 0;
}
.completeness-text { font-size: 13px; color: var(--color-ink-soft); }
.completeness-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-left: auto; }
.completeness-tag {
  font-size: 12px; color: var(--color-primary); background: var(--color-paper);
  border: 1px solid rgba(196, 148, 100, .35); border-radius: 2px; padding: 2px 8px;
}
.dialog-footnote { float: left; font-size: 12px; color: var(--color-neutral-500); }
@media (max-width: 900px) {
  .chart-controls { margin-left: 0; }
  .trend-chart { height: 300px; }
  .stat-number { font-size: 30px; }
}
</style>
