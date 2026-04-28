<template>
  <div class="stats-panel">
    <h3 class="section-title">家族统计</h3>
    
    <el-empty v-if="!dbLoaded" description="请先打开数据库" :image-size="100" />
    
    <template v-else>
      <el-row :gutter="20" class="stats-grid">
        <el-col :span="6">
          <el-card shadow="hover" class="stat-card">
            <div class="stat-icon total">
              <el-icon><User /></el-icon>
            </div>
            <div class="stat-content">
              <div class="stat-value">{{ stats.totalPersons }}</div>
              <div class="stat-label">总人数</div>
            </div>
          </el-card>
        </el-col>
        
        <el-col :span="6">
          <el-card shadow="hover" class="stat-card">
            <div class="stat-icon male">
              <el-icon><Male /></el-icon>
            </div>
            <div class="stat-content">
              <div class="stat-value">{{ stats.maleCount }}</div>
              <div class="stat-label">男性</div>
            </div>
          </el-card>
        </el-col>
        
        <el-col :span="6">
          <el-card shadow="hover" class="stat-card">
            <div class="stat-icon female">
              <el-icon><Female /></el-icon>
            </div>
            <div class="stat-content">
              <div class="stat-value">{{ stats.femaleCount }}</div>
              <div class="stat-label">女性</div>
            </div>
          </el-card>
        </el-col>
        
        <el-col :span="6">
          <el-card shadow="hover" class="stat-card">
            <div class="stat-icon generation">
              <el-icon><Connection /></el-icon>
            </div>
            <div class="stat-content">
              <div class="stat-value">{{ stats.maxGeneration }}</div>
              <div class="stat-label">代数</div>
            </div>
          </el-card>
        </el-col>
      </el-row>
      
      <el-row :gutter="20" class="stats-grid" style="margin-top: 20px">
        <el-col :span="12">
          <el-card shadow="hover">
            <template #header>
              <div class="card-header">
                <span>世代分布</span>
              </div>
            </template>
            <div ref="generationChartRef" class="mini-chart"></div>
          </el-card>
        </el-col>
        
        <el-col :span="12">
          <el-card shadow="hover">
            <template #header>
              <div class="card-header">
                <span>性别比例</span>
              </div>
            </template>
            <div ref="genderChartRef" class="mini-chart"></div>
          </el-card>
        </el-col>
      </el-row>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted, watch, inject, computed } from 'vue'
import * as echarts from 'echarts'
import { User, Male, Female, Connection } from '@element-plus/icons-vue'
import { GenealogyDB } from '../utils/db'

// 从全局状态获取数据库状态
const { state } = inject('store')
const dbLoaded = computed(() => state.dbLoaded)

const stats = ref({
  totalPersons: 0,
  maleCount: 0,
  femaleCount: 0,
  maxGeneration: 0,
  marriageCount: 0
})

const generationChartRef = ref(null)
const genderChartRef = ref(null)
let generationChart = null
let genderChart = null

// 加载统计数据
const loadStats = () => {
  if (dbLoaded.value) {
    stats.value = GenealogyDB.getStats()
    initCharts()
  }
}

// 初始化图表
const initCharts = () => {
  initGenerationChart()
  initGenderChart()
}

// 世代分布图
const initGenerationChart = () => {
  if (!generationChartRef.value) return
  
  generationChart = echarts.init(generationChartRef.value)
  
  const db = GenealogyDB.getDb()
  const result = db.exec(`
    SELECT generation, COUNT(*) as count 
    FROM persons 
    GROUP BY generation 
    ORDER BY generation
  `)
  
  const generations = []
  const counts = []
  
  if (result.length > 0) {
    result[0].values.forEach(row => {
      generations.push(`第${row[0]}代`)
      counts.push(row[1])
    })
  }
  
  const option = {
    tooltip: { trigger: 'axis' },
    grid: { top: 10, right: 10, bottom: 20, left: 40 },
    xAxis: {
      type: 'category',
      data: generations,
      axisLabel: { rotate: 45 }
    },
    yAxis: {
      type: 'value',
      minInterval: 1
    },
    series: [
      {
        type: 'bar',
        data: counts,
        itemStyle: {
          color: 'var(--color-primary)'
        }
      }
    ]
  }
  
  generationChart.setOption(option)
}

// 性别比例图
const initGenderChart = () => {
  if (!genderChartRef.value) return
  
  genderChart = echarts.init(genderChartRef.value)
  
  const option = {
    tooltip: { trigger: 'item' },
    series: [
      {
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 10,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: true,
          formatter: '{b}: {c} ({d}%)'
        },
        data: [
          { value: stats.value.maleCount, name: '男性', itemStyle: { color: '#1890ff' } },
          { value: stats.value.femaleCount, name: '女性', itemStyle: { color: '#f5222d' } }
        ]
      }
    ]
  }
  
  genderChart.setOption(option)
}

// 窗口大小变化
window.addEventListener('resize', () => {
  generationChart && generationChart.resize()
  genderChart && genderChart.resize()
})

// 监听数据库变化
watch(() => state.dbLoaded, () => {
  loadStats()
})

onMounted(() => {
  loadStats()
})
</script>

<style scoped>
.stats-panel {
  background: white;
  border-radius: 8px;
  padding: var(--space-4);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.section-title {
  margin: 0 0 var(--space-4) 0;
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-neutral-900);
  padding-bottom: var(--space-2);
  border-bottom: 2px solid var(--color-primary);
}

.stats-grid {
  margin-bottom: 0;
}

.stat-card {
  display: flex;
  align-items: center;
  padding: var(--space-3);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  min-height: 120px;
}

.stat-icon {
  width: 50px;
  height: 50px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: var(--space-3);
  font-size: 24px;
}

.stat-icon.total {
  background: var(--color-primary);
  color: white;
}

.stat-icon.male {
  background: var(--color-primary);
  color: white;
}

.stat-icon.female {
  background: var(--color-secondary);
  color: white;
}

.stat-icon.generation {
  background: var(--color-secondary);
  color: white;
}

.stat-content {
  flex: 1;
}

.stat-value {
  font-size: 28px;
  font-weight: bold;
  color: var(--color-neutral-900);
  line-height: 1;
}

.stat-label {
  font-size: var(--text-sm);
  color: var(--color-neutral-500);
  margin-top: var(--space-1);
}

.card-header {
  font-weight: 600;
  font-size: var(--text-sm);
  color: var(--color-neutral-900);
}

.mini-chart {
  height: 200px;
}
</style>