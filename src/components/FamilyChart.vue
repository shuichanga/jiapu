<template>
  <div class="family-chart">
    <div class="chart-header">
      <h3 class="section-title">世系图</h3>
      <div class="chart-controls">
        <el-radio-group v-model="chartType" @change="switchChartType">
          <el-radio-button label="宝塔式"></el-radio-button>
          <el-radio-button label="平行式"></el-radio-button>
        </el-radio-group>
        <el-button size="small" @click="zoomIn">
          <el-icon><Plus /></el-icon>
        </el-button>
        <el-button size="small" @click="zoomOut">
          <el-icon><Minus /></el-icon>
        </el-button>
        <el-button size="small" @click="resetZoom">重置</el-button>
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
    
    <div ref="chartRef" class="chart-container"></div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import * as echarts from 'echarts'
import { Plus, Minus, FolderOpened, Refresh } from '@element-plus/icons-vue'
import { GenealogyDB } from '../utils/db'

const chartRef = ref(null)
let chart = null
const chartType = ref('宝塔式')

const emit = defineEmits(['open-db', 'refresh'])

// 初始化图表
const initChart = () => {
  if (!chartRef.value) return
  
  chart = echarts.init(chartRef.value)
  loadData()
  
  // 启用滚轮缩放和鼠标拖拽
  chart.on('wheel', handleWheelZoom)
  
  // 启用鼠标拖拽
  chart.getZr().on('mousedown', handleMouseDown)
  chart.getZr().on('mousemove', handleMouseMove)
  chart.getZr().on('mouseup', handleMouseUp)
  chart.getZr().on('mouseout', handleMouseUp)
  
  window.addEventListener('resize', handleResize)
}

// 鼠标滚轮缩放
const handleWheelZoom = (event) => {
  event.preventDefault()
  const option = chart.getOption()
  const currentZoom = option.series[0].zoom || 1
  // 调整缩放灵敏度，使操作更加平滑
  const delta = event.deltaY > 0 ? -0.05 : 0.05
  const newZoom = Math.max(0.3, Math.min(4, currentZoom + delta))
  
  chart.setOption({
    series: [{ zoom: newZoom }]
  })
}

// 切换图表类型
const switchChartType = () => {
  // 销毁旧图表
  if (chart) {
    chart.dispose()
  }
  // 重新初始化图表
  initChart()
}

// 鼠标拖拽相关变量
let isDragging = false
let startX = 0
let startY = 0
let startRoam = { x: 0, y: 0 }

// 鼠标按下事件
const handleMouseDown = (event) => {
  isDragging = true
  startX = event.offsetX
  startY = event.offsetY
  const option = chart.getOption()
  startRoam = option.series[0].roam || { x: 0, y: 0 }
}

// 鼠标移动事件
const handleMouseMove = (event) => {
  if (!isDragging) return
  
  const deltaX = event.offsetX - startX
  const deltaY = event.offsetY - startY
  
  // 使用 ECharts 的 dispatchAction 方法来实现更流畅的拖拽
  chart.dispatchAction({
    type: 'roam',
    seriesIndex: 0,
    dx: deltaX,
    dy: deltaY
  })
  
  // 更新起始位置，以便下次计算
  startX = event.offsetX
  startY = event.offsetY
}

// 鼠标释放事件
const handleMouseUp = () => {
  isDragging = false
}

// 调整树的展开状态（默认全部展开）
const adjustTreeExpansion = () => {
  // 默认全部展开，设置一个较大的值
  const maxLevel = 10 // 足够大的值，确保所有节点都展开
  
  // 获取当前配置
  const option = chart.getOption()
  
  // 只有当展开深度发生变化时才重新渲染
  if (option.series[0].initialTreeDepth !== maxLevel) {
    // 简化实现：直接通过更新配置来控制展开深度
    // ECharts 的树图会根据 initialTreeDepth 重新渲染
    const treeData = GenealogyDB.getTreeData()
    const chartData = convertToChartData(treeData)
    
    // 重新设置配置，触发重新渲染
    chart.setOption({
      series: [{
        type: 'tree',
        data: chartData,
        top: '5%',
        left: '10%',
        bottom: '5%',
        right: '10%',
        symbolSize: 20,
        label: {
          position: 'right',
          verticalAlign: 'middle',
          align: 'left',
          fontSize: 14,
          formatter: (params) => {
            return params.name + (params.data.gender === 'M' ? ' ♂' : ' ♀')
          }
        },
        emphasis: {
          focus: 'descendant'
        },
        expandAndCollapse: true,
        initialTreeDepth: maxLevel,
        animationDuration: 750, // 增加动画时长，使过渡更加平滑
        animationDurationUpdate: 1000, // 增加更新动画时长
        roam: true, // 启用鼠标拖拽和滚轮缩放
        itemStyle: {
          color: (params) => {
            return params.data.gender === 'M' ? '#1890ff' : '#f5222d'
          }
        },
        edgeShape: 'polyline',
        lineStyle: {
          curveness: 0
        },
        zoom: option.series[0].zoom || 1
      }]
    })
  }
}

// 加载数据
const loadData = () => {
  const treeData = GenealogyDB.getTreeData()
  const chartData = convertToChartData(treeData)
  
  // 根据图表类型设置不同的配置
  const isVertical = chartType.value === '宝塔式'
  
  const option = {
    tooltip: {
      trigger: 'item',
      formatter: (params) => {
        const data = params.data
        return `
          <div style="padding: 10px">
            <p style="margin: 0; font-weight: bold">${data.name}</p>
            <p style="margin: 5px 0 0 0; font-size: 12px; color: #666">
              ${data.gender === 'M' ? '男' : '女'} | 第${data.generation}代
            </p>
            ${data.birth_date ? `<p style="margin: 5px 0 0 0; font-size: 12px">出生: ${data.birth_date}</p>` : ''}
            ${data.death_date ? `<p style="margin: 5px 0 0 0; font-size: 12px">逝世: ${data.death_date}</p>` : ''}
          </div>
        `
      }
    },
    series: [
      {
        type: 'tree',
        data: chartData,
        top: isVertical ? '5%' : '10%',
        left: isVertical ? '10%' : '5%',
        bottom: isVertical ? '5%' : '10%',
        right: isVertical ? '10%' : '5%',
        symbolSize: 20,
        label: {
          position: isVertical ? 'right' : 'bottom',
          verticalAlign: isVertical ? 'middle' : 'top',
          align: isVertical ? 'left' : 'center',
          fontSize: 14,
          lineHeight: 20,
          formatter: (params) => {
            const genderText = params.data.gender === 'F' ? ' 女' : ''
            const spouseInfo = params.data.spouseInfo || ''
            return `{name|${params.name}}${genderText}\n${spouseInfo}`
          },
          rich: {
            name: {
              fontWeight: 'bold',
              lineHeight: 20
            }
          }
        },
        emphasis: {
          focus: 'descendant'
        },
        expandAndCollapse: true,
        initialTreeDepth: 10, // 默认全部展开
        animationDuration: 550,
        animationDurationUpdate: 750,
        roam: true, // 启用鼠标拖拽和滚轮缩放
        itemStyle: {
          color: (params) => {
            return params.data.gender === 'M' ? '#1890ff' : '#f5222d'
          }
        },
        edgeShape: 'polyline',
        edgeForkPosition: isVertical ? '63%' : '50%', // 控制分支位置
        lineStyle: {
          curveness: 0
        },
        orient: isVertical ? 'TB' : 'LR', // 宝塔式：从上到下，平行式：从左到右
        // 为平行式调整布局参数
        nodePadding: isVertical ? 20 : 10,
        levelPadding: isVertical ? 20 : 40,
        // 为平行式调整子节点布局
        expandAndCollapse: true,
        // 为不同图表类型设置不同的布局方向
        layout: 'orthogonal'
      }
    ]
  }
  
  chart.setOption(option)
}

// 转换数据格式
const convertToChartData = (nodes) => {
  return nodes.map(node => {
    // 构建配偶名字字符串
    let spouseInfo = ''
    if (node.spouses && node.spouses.length > 0) {
      const spouseNames = node.spouses.map(spouse => `【偶】${spouse.name}`).join('')
      spouseInfo = spouseNames
    }
    
    return {
      name: node.name,
      spouseInfo: spouseInfo,
      gender: node.gender,
      generation: node.generation,
      birth_date: node.birth_date,
      death_date: node.death_date,
      children: node.children ? convertToChartData(node.children) : []
    }
  })
}

// 缩放
const zoomIn = () => {
  const option = chart.getOption()
  const currentZoom = option.series[0].zoom || 1
  const newZoom = Math.min(4, currentZoom + 0.1)
  chart.setOption({
    series: [{ zoom: newZoom }]
  })
}

const zoomOut = () => {
  const option = chart.getOption()
  const currentZoom = option.series[0].zoom || 1
  if (currentZoom > 0.3) {
    const newZoom = Math.max(0.3, currentZoom - 0.1)
    chart.setOption({
      series: [{ zoom: newZoom }]
    })
  }
}

const resetZoom = () => {
  const newZoom = 1
  chart.setOption({
    series: [{ zoom: newZoom }]
  })
}

// 窗口大小变化
const handleResize = () => {
  chart && chart.resize()
}

// 监听数据变化
watch(() => GenealogyDB.getDb(), () => {
  loadData()
})

onMounted(() => {
  initChart()
})
</script>

<style scoped>
.family-chart {
  background: white;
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

.chart-container {
  flex: 1;
  min-height: 500px;
  border: 1px solid var(--color-neutral-200);
  border-radius: 6px;
}
</style>
