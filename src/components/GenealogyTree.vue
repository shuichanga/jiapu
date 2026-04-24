<template>
  <div class="genealogy-tree">
    <div class="tree-header">
      <h3 class="section-title">族谱树</h3>
      <el-button type="primary" size="small" @click="expandAll">全部展开</el-button>
      <el-button size="small" @click="collapseAll">全部收起</el-button>
    </div>
    
    <div class="tree-content" ref="treeContainer">
      <TreeNode
          v-for="root in treeData"
          :key="root.id"
          :node="root"
          :level="0"
          :selected-person-id="selectedPersonId"
          @select="handleSelect"
          @add-spouse="handleAddSpouse"
          @add-child="handleAddChild"
          @reorder-children="handleReorderChildren"
        />
      
      <el-empty v-if="treeData.length === 0" description="暂无数据，请添加始祖">
        <el-button type="primary" @click="$emit('add-first-person')">添加始祖</el-button>
      </el-empty>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import TreeNode from './TreeNode.vue'
import { GenealogyDB } from '../utils/db'

const props = defineProps({
  data: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['select', 'add-spouse', 'add-child', 'add-first-person', 'reorder-children'])

const treeData = ref([])
const treeContainer = ref(null)
const selectedPersonId = ref(null)

// 加载树数据
const loadTreeData = () => {
  treeData.value = GenealogyDB.getTreeData()
}

// 展开所有节点
const expandAll = () => {
  // 通过自定义事件传递
  document.dispatchEvent(new CustomEvent('tree-expand-all'))
}

// 收起所有节点
const collapseAll = () => {
  document.dispatchEvent(new CustomEvent('tree-collapse-all'))
}

// 选择人员
const handleSelect = (person) => {
  selectedPersonId.value = person.id
  emit('select', person)
}

// 添加配偶
const handleAddSpouse = (person) => {
  emit('add-spouse', person)
}

// 添加子女
const handleAddChild = (person) => {
  emit('add-child', person)
}

// 处理子节点重新排序
const handleReorderChildren = (data) => {
  console.log('GenealogyTree 处理排序:', data)
  emit('reorder-children', data)
}

// 监听数据变化
watch(() => props.data, () => {
  loadTreeData()
}, { immediate: true })

// 暴露方法给父组件
defineExpose({
  loadTreeData
})
</script>

<style scoped>
.genealogy-tree {
  background: white;
  border-radius: 8px;
  padding: var(--space-4);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  height: 100%;
  display: flex;
  flex-direction: column;
}

.tree-header {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--color-neutral-200);
}

.section-title {
  flex: 1;
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-neutral-900);
}

.tree-content {
  flex: 1;
  overflow-y: auto;
  padding-right: var(--space-2);
}
</style>