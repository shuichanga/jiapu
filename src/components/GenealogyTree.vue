<template>
  <div class="genealogy-tree">
    <div class="tree-header">
      <h3 class="section-title">族谱树</h3>
      <!-- 标题右侧扩展位（如数据源标签），由父组件注入 -->
      <slot name="header-extra"></slot>
      <div class="header-actions">
        <el-button size="small" @click="$emit('open-db')">
          <el-icon><FolderOpened /></el-icon>
          打开数据库
        </el-button>
        <el-dropdown trigger="hover" placement="bottom-end" @command="handleDataCommand">
          <el-button size="small">
            导入导出
            <el-icon class="el-icon--right"><ArrowDown /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="save-db" :disabled="readonly">保存</el-dropdown-item>
              <el-dropdown-item command="save-as-db">另存为</el-dropdown-item>
              <el-dropdown-item command="export-backup">导出备份</el-dropdown-item>
              <el-dropdown-item command="import-merge" :disabled="readonly">导入合并</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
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
          :key="`${root.id}-${treeVersion}`"
          :node="root"
          :level="0"
          :selected-person-id="selectedPersonId"
          :readonly="readonly"
          :expand-ctx="expandCtx"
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
import { ref, reactive, watch } from 'vue'
import { FolderOpened, ArrowDown, Plus, Calendar } from '@element-plus/icons-vue'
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
  'export-backup',
  'import-merge',
  'gan-zhi-conversion'
])

const handleDataCommand = (command) => emit(command)

const treeData = ref([])
const treeContainer = ref(null)
const selectedPersonId = ref(null)
const isAllExpanded = ref(false)
const treeVersion = ref(0)
/* 全树共享展开状态：map 存显式设置，mode 为全局展开/收起模式；逐层 props 下发 */
const expandCtx = reactive({ map: new Map(), mode: null })

// 加载树数据；resetExpand=true 时清空展开状态，恢复默认展开前5层
const loadTreeData = ({ resetExpand = false } = {}) => {
  treeData.value = GenealogyDB.getTreeData()
  if (resetExpand) {
    expandCtx.map.clear()
    expandCtx.mode = null
    treeVersion.value += 1
    isAllExpanded.value = false
  }
}

// 切换展开/收起所有节点：清掉逐节点显式状态，用全局模式统一控制
const toggleExpandAll = () => {
  expandCtx.map.clear()
  if (isAllExpanded.value) {
    expandCtx.mode = false
    isAllExpanded.value = false
  } else {
    expandCtx.mode = true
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
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber),
    repeating-linear-gradient(90deg, transparent 0 28px, rgba(160, 138, 108, .028) 28px 29px);
  background-blend-mode: multiply, normal;
  border-radius: 2px;
  padding: var(--space-4);
  box-shadow: 0 2px 4px rgba(74, 58, 38, .06), 0 14px 30px -14px rgba(74, 58, 38, .22);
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
  border-bottom: 1px solid rgba(196, 148, 100, .3);
}

.section-title {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 600;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  color: var(--color-ink);
  white-space: nowrap;
}

@media (max-width: 640px) {
  .tree-header { flex-wrap: wrap; }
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
