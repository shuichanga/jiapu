<template>
  <div class="statistics-page">
    <el-empty v-if="!dbLoaded" description="请先打开数据库" :image-size="200">
      <el-button type="primary" @click="handleOpenDb">打开数据库</el-button>
    </el-empty>

    <template v-else>
      <!-- 上排统计卡片 -->
      <el-row :gutter="20" class="stats-row">
        <el-col :xs="24" :sm="8" :md="8" :lg="8" :xl="8">
          <el-card shadow="hover" class="stat-card">
            <div class="stat-content">
              <div class="stat-main">
                <div class="stat-number">{{ stats.totalPersons }}</div>
                <div class="stat-label">总人数</div>
              </div>
              <div ref="genderPie1Ref" class="gender-bar"></div>
            </div>
          </el-card>
        </el-col>

        <el-col :xs="24" :sm="8" :md="8" :lg="8" :xl="8">
          <el-card shadow="hover" class="stat-card">
            <div class="stat-content-center">
              <div class="stat-number">{{ stats.maxGeneration }}</div>
              <div class="stat-label">总世代数</div>
            </div>
          </el-card>
        </el-col>

        <el-col :xs="24" :sm="8" :md="8" :lg="8" :xl="8">
          <el-card shadow="hover" class="stat-card">
            <div class="stat-content">
              <div class="stat-main">
                <div class="stat-number">{{ stats.livingCount }}</div>
                <div class="stat-label">在世总人数</div>
              </div>
              <div ref="genderPie2Ref" class="gender-bar"></div>
            </div>
          </el-card>
        </el-col>
      </el-row>

      <!-- 下排图表卡片 -->
      <el-row :gutter="20" class="chart-row">
        <el-col :span="24">
          <el-card shadow="hover" class="chart-card">
            <template #header>
              <div class="chart-header">
                <span>近十代人数量趋势</span>
              </div>
            </template>
            <div ref="lineChartRef" class="line-chart"></div>
          </el-card>
        </el-col>
      </el-row>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted, watch, inject, computed, nextTick } from 'vue'
import * as echarts from 'echarts'
import { GenealogyDB } from '../utils/db'
import { ElMessage } from 'element-plus'

const { state, actions } = inject('store')
const dbLoaded = computed(() => state.dbLoaded)

/* 图表色板：从 main.css 的 design token 读取（ECharts 画在 canvas，不解析 var()，故取计算值） */
const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
const palette = {
  male: cssVar('--chart-male') || '#508674',
  female: cssVar('--chart-female') || '#c49464',
  grid: cssVar('--chart-grid') || '#e8f2ee',
  axis: cssVar('--chart-axis') || 'var(--color-ink-muted)'
}

const stats = ref({
  totalPersons: 0,
  maleCount: 0,
  femaleCount: 0,
  maxGeneration: 0,
  livingCount: 0,
  livingMaleCount: 0,
  livingFemaleCount: 0
})

const lineChartRef = ref(null)
const genderPie1Ref = ref(null)
const genderPie2Ref = ref(null)
let lineChart = null
let genderPie1 = null
let genderPie2 = null

const loadStats = () => {
  if (dbLoaded.value) {
    stats.value = GenealogyDB.getStats()
    nextTick(() => {
      initLineChart()
      initGenderPie1()
      initGenderPie2()
    })
  }
}

const handleOpenDb = async () => {
  const success = await GenealogyDB.openFile()
  if (success) {
    actions.setDbLoaded(true)
    ElMessage.success('数据库加载成功')
    loadStats()
  }
}

const initLineChart = () => {
  if (!lineChartRef.value) return

  if (lineChart) {
    lineChart.dispose()
  }

  lineChart = echarts.init(lineChartRef.value)

  const recentData = GenealogyDB.getRecentGenerations(10)
  const xData = recentData.map(item => `第${item.generation}代`)
  const yData = recentData.map(item => item.count)

  const option = {
    tooltip: {
      trigger: 'axis',
      formatter: '{b}: {c}人'
    },
    grid: {
      top: 30,
      right: 30,
      bottom: 30,
      left: 50
    },
    xAxis: {
      type: 'category',
      data: xData,
      axisLine: {
        lineStyle: {
          color: palette.grid
        }
      },
      axisLabel: {
        color: palette.axis
      }
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLine: {
        show: false
      },
      axisTick: {
        show: false
      },
      splitLine: {
        lineStyle: {
          color: palette.grid
        }
      },
      axisLabel: {
        color: palette.axis
      }
    },
    series: [
      {
        type: 'line',
        data: yData,
        smooth: true,
        symbol: 'circle',
        symbolSize: 8,
        lineStyle: {
          color: '#508674',
          width: 3
        },
        itemStyle: {
          color: '#508674',
          borderWidth: 2,
          borderColor: '#fff'
        },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(80, 134, 116, 0.25)' },
              { offset: 1, color: 'rgba(80, 134, 116, 0.02)' }
            ]
          }
        }
      }
    ]
  }

  lineChart.setOption(option)
}

const initGenderPie1 = () => {
  if (!genderPie1Ref.value) return

  if (genderPie1) {
    genderPie1.dispose()
  }

  genderPie1 = echarts.init(genderPie1Ref.value)

  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c}人 ({d}%)'
    },
    series: [
      {
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['50%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 4,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: false
        },
        data: [
          { value: stats.value.maleCount, name: '男', itemStyle: { color: palette.male } },
          { value: stats.value.femaleCount, name: '女', itemStyle: { color: palette.female } }
        ]
      }
    ]
  }

  genderPie1.setOption(option)
}

const initGenderPie2 = () => {
  if (!genderPie2Ref.value) return

  if (genderPie2) {
    genderPie2.dispose()
  }

  genderPie2 = echarts.init(genderPie2Ref.value)

  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c}人 ({d}%)'
    },
    series: [
      {
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['50%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 4,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: false
        },
        data: [
          { value: stats.value.livingMaleCount, name: '男', itemStyle: { color: palette.male } },
          { value: stats.value.livingFemaleCount, name: '女', itemStyle: { color: palette.female } }
        ]
      }
    ]
  }

  genderPie2.setOption(option)
}

const handleResize = () => {
  lineChart && lineChart.resize()
  genderPie1 && genderPie1.resize()
  genderPie2 && genderPie2.resize()
}

window.addEventListener('resize', handleResize)

watch(() => state.dbLoaded, () => {
  loadStats()
})

onMounted(() => {
  loadStats()
})
</script>

<style scoped>
.statistics-page {
  height: calc(100vh - 60px);
  max-width: 1400px;
  margin: 0 auto;
  width: 100%;
  padding: var(--space-3);
}

.stats-row {
  margin-bottom: 20px;
}

.stat-card {
  text-align: center;
  border-radius: 16px;
  transition: all 0.3s ease;
  min-height: 140px;
}

.stat-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
}

.stat-content {
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding: 16px;
}

.stat-content-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 16px;
  height: 100%;
}

.stat-main {
  text-align: left;
}

.stat-number {
  font-size: 36px;
  font-weight: 700;
  color: #508674;
  line-height: 1.2;
}

.stat-label {
  font-size: 14px;
  color: var(--color-ink-muted);
  margin-top: 4px;
}

.gender-bar {
  height: 80px;
  width: 100px;
}

.chart-card {
  border-radius: 16px;
}

.chart-header {
  font-weight: 600;
  font-size: 16px;
  color: var(--color-ink);
}

.line-chart {
  height: 350px;
  width: 100%;
}

@media (max-width: 768px) {
  .statistics-page {
    padding: 16px;
  }

  .stats-row .el-col {
    margin-bottom: 16px;
  }

  .stat-number {
    font-size: 28px;
  }

  .stat-content {
    flex-direction: column;
    gap: 12px;
  }

  .stat-main {
    text-align: center;
  }

  .gender-bar {
    width: 120px;
    height: 70px;
  }

  .line-chart {
    height: 280px;
  }
}
</style>