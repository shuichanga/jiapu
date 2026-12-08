<template>
  <div class="genealogy-tree">
    <div class="tree-header">
      <h3 class="section-title">族谱树</h3>
      <!-- 标题右侧扩展位（如数据源标签），由父组件注入 -->
      <slot name="header-extra"></slot>
      <div class="header-actions">
        <el-button type="primary" size="small" @click="$emit('open-db')">
          <el-icon><FolderOpened /></el-icon>
          打开数据库
        </el-button>
        <el-button size="small" @click="$emit('save-db')" :disabled="readonly">
          <el-icon><Download /></el-icon>
          保存
        </el-button>
        <el-button size="small" @click="$emit('save-as-db')">
          <el-icon><Download /></el-icon>
          另存为
        </el-button>
        <!-- 只读模式下按钮语义 = 新建本地族谱（在线库不受影响），不受 hasFirstPerson 限制 -->
        <el-button type="success" size="small" @click="$emit('add-first-person')" :disabled="hasFirstPerson && !readonly">
          <el-icon><Plus /></el-icon>
          {{ readonly ? '新建本地族谱' : '添加始祖' }}
        </el-button>
        <el-button type="info" size="small" @click="$emit('gan-zhi-conversion')">
          <el-icon><Calendar /></el-icon>
          纪年转换
        </el-button>
        <el-button :type="isAllExpanded ? 'default' : 'primary'" size="small" @click="toggleExpandAll">
          {{ isAllExpanded ? '全部收起' : '全部展开' }}
        </el-button>
      </div>
    </div>

    <div class="tree-content" ref="treeContainer">
      <TreeNode
          v-for="root in treeData"
          :key="root.id"
          :node="root"
          :level="0"
          :selected-person-id="selectedPersonId"
          :readonly="readonly"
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
import { FolderOpened, Download, Plus, Calendar } from '@element-plus/icons-vue'
import TreeNode from './TreeNode.vue'
import { GenealogyDB } from '../utils/db'

const props = defineProps({
  data: {
    type: Array,
    default: () => []
  },
  hasFirstPerson: {
    type: Boolean,
    default: false
  },
  readonly: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits([
  'select',
  'add-spouse',
  'add-child',
  'add-first-person',
  'reorder-children',
  'open-db',
  'save-db',
  'save-as-db',
  'gan-zhi-conversion'
])

const treeData = ref([])
const treeContainer = ref(null)
const selectedPersonId = ref(null)
const isAllExpanded = ref(false)

// 加载树数据
const loadTreeData = () => {
  treeData.value = GenealogyDB.getTreeData()
}

// 切换展开/收起所有节点
const toggleExpandAll = () => {
  if (isAllExpanded.value) {
    document.dispatchEvent(new CustomEvent('tree-collapse-all'))
    isAllExpanded.value = false
  } else {
    document.dispatchEvent(new CustomEvent('tree-expand-all'))
    isAllExpanded.value = true
  }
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
  margin-top: var(--space-3);
}

.tree-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--color-neutral-200);
}

.section-title {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-neutral-900);
  white-space: nowrap;
}

.header-actions {
  display: flex;
  gap: 3px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.header-actions .el-button {
  margin-left: 0 !important;
  margin-right: 0 !important;
}

.tree-content {
  flex: 1;
  overflow-y: auto;
  padding-right: var(--space-2);
}
</style>
