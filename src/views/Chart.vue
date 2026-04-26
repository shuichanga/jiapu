<template>
  <div class="chart-page">
    <FamilyChart
      v-if="state.dbLoaded"
      @open-db="handleOpenDb"
      @refresh="handleRefresh"
    />
    
    <el-empty v-else description="请先打开数据库" :image-size="200">
      <el-button type="primary" @click="handleOpenDb">打开数据库</el-button>
    </el-empty>
  </div>
</template>

<script setup>
import { inject } from 'vue'
import { ElMessage } from 'element-plus'
import FamilyChart from '../components/FamilyChart.vue'
import { GenealogyDB } from '../utils/db'

// 从全局状态获取数据库状态
const { state, actions } = inject('store')

// 打开数据库
const handleOpenDb = async () => {
  const success = await GenealogyDB.openFile()
  if (success) {
    actions.setDbLoaded(true)
    ElMessage.success('数据库加载成功')
  }
}

// 刷新
const handleRefresh = () => {
  // 触发重新加载
  window.dispatchEvent(new Event('resize'))
}
</script>

<style scoped>
.chart-page {
  height: calc(100vh - 60px);
  display: flex;
  flex-direction: column;
  max-width: 1400px;
  margin: 0 auto;
  width: 100%;
}
</style>
