<template>
  <div class="tree-node" :class="{ 'is-expanded': isExpanded }" :data-person-id="String(node.id)">
    <div class="node-content">
      <div class="node-expand" @click="toggleExpand">
        <el-icon v-if="hasChildren">
          <ArrowRight v-if="!isExpanded" />
          <ArrowDown v-else />
        </el-icon>
        <span v-else class="placeholder"></span>
      </div>
      
      <div class="node-info" @click="handleSelect" :class="{ active: isActive }">
        <span class="node-name">
          <span class="gender-badge" :class="node.gender">{{ node.gender === 'M' ? '男' : '女' }}</span>
          {{ node.name }}
        </span>
        <span class="node-generation" v-if="node.generation">第{{ node.generation }}代</span>
      </div>
      
      <!-- 配偶信息 -->
      <div class="node-spouses" v-if="node.spouses && node.spouses.length > 0">
        <div class="spouse-item" v-for="spouse in node.spouses" :key="spouse.id" @click="handleSelectSpouse(spouse)">
          <span class="spouse-name">【偶】{{ spouse.name }}</span>
        </div>
      </div>
      
      <div class="node-actions" v-if="!readonly">
        <el-tooltip content="添加配偶" placement="top">
          <el-button type="success" size="small" circle @click.stop="handleAddSpouse">
            <el-icon><Plus /></el-icon>
          </el-button>
        </el-tooltip>
        <el-tooltip content="添加子女" placement="top">
          <el-button type="primary" size="small" circle @click.stop="handleAddChild">
            <el-icon><User /></el-icon>
          </el-button>
        </el-tooltip>
      </div>
    </div>

    <div class="node-children" v-if="isExpanded && hasChildren">
      <div class="children-container">
        <div class="children-list">
          <div
            class="child-wrapper"
            v-for="(child, index) in node.children"
            :key="child.id"
            draggable="true"
            @dragstart.stop="handleDragStart($event, child, index)"
            @dragover.stop="handleDragOver($event)"
            @drop.stop="handleDrop($event, child, index)"
            style="cursor: move;"
          >
            <div class="horizontal-line"></div>
            <TreeNode
              :node="child"
              :level="level + 1"
              :selected-person-id="selectedPersonId"
              :readonly="readonly"
              :expand-ctx="expandCtx"
              @select="$emit('select', $event)"
              @add-spouse="$emit('add-spouse', $event)"
              @add-child="$emit('add-child', $event)"
              @reorder-children="$emit('reorder-children', $event)"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { ArrowRight, ArrowDown, Plus, User } from '@element-plus/icons-vue'

const collectDescendantIds = (node) => {
  const ids = []
  const walk = (n) => {
    for (const child of n.children || []) {
      ids.push(child.id)
      walk(child)
    }
  }
  walk(node)
  return ids
}

const props = defineProps({
  node: {
    type: Object,
    required: true
  },
  level: {
    type: Number,
    default: 0
  },
  selectedPersonId: {
    type: [Number, String, null],
    default: null
  },
  readonly: {
    type: Boolean,
    default: false
  },
  // 全树共享的展开状态：map(id -> 显式展开)，由 GenealogyTree 统一下发
  expandCtx: {
    type: Object,
    required: true
  }
})

const emit = defineEmits(['select', 'add-spouse', 'add-child', 'reorder-children'])

const draggedNode = ref(null)
const draggedIndex = ref(-1)

// 展开状态：显式设置优先 > 全局展开/收起模式 > 默认展开前5层（level 0~3）
// 状态存在共享 reactive 对象中，随 props 逐层下发，所有递归节点读写同一份
const isExpanded = computed({
  get() {
    const map = props.expandCtx.map
    if (map.has(props.node.id)) return !!map.get(props.node.id)
    if (props.expandCtx.mode !== null) return props.expandCtx.mode
    return props.level < 4
  },
  set(value) {
    props.expandCtx.map.set(props.node.id, !!value)
  }
})

const isActive = computed(() => {
  return props.selectedPersonId === props.node.id
})

const hasChildren = computed(() => {
  return props.node.children && props.node.children.length > 0
})

// 三角按钮：展开时只露出直属下一代，所有后代显式收起；收起时仅关闭本节点
const toggleExpand = () => {
  if (!hasChildren.value) return
  const next = !isExpanded.value
  isExpanded.value = next
  for (const id of collectDescendantIds(props.node)) {
    props.expandCtx.map.set(id, false)
  }
}

const handleSelect = () => {
  emit('select', props.node)
}

const handleAddSpouse = () => {
  emit('add-spouse', props.node)
}

const handleAddChild = () => {
  emit('add-child', props.node)
}

// 选择配偶
const handleSelectSpouse = (spouse) => {
  emit('select', spouse)
}

// 拖动开始
const handleDragStart = (event, child, index) => {
  draggedNode.value = child
  draggedIndex.value = index
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', child.id)
}

// 拖动悬停
const handleDragOver = (event) => {
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
}

// 拖动放置：同父兄弟调序，向上发出 reorder-children
const handleDrop = (event, targetChild, targetIndex) => {
  event.preventDefault()

  if (!draggedNode.value) {
    draggedIndex.value = -1
    return
  }

  if (draggedIndex.value !== targetIndex) {
    emit('reorder-children', {
      parentId: props.node.id,
      fromIndex: draggedIndex.value,
      toIndex: targetIndex
    })
  }

  draggedNode.value = null
  draggedIndex.value = -1
}

</script>

<style scoped>
.tree-node {
  margin: 0;
}

.node-content {
  display: flex;
  min-height: 28px;
  align-items: center;
  padding: 4px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  flex-wrap: nowrap;
  gap: var(--space-1);
}

.node-content:hover {
  background: var(--color-neutral-100);
}

.node-expand {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  margin-right: 0;
  flex-shrink: 0;
}

.placeholder {
  width: 20px;
  flex-shrink: 0;
}

.node-info {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 4px 2px;
  border-radius: 4px;
  white-space: nowrap;
}

.node-info.active {
  background: #e6f7ff;
  border: 1px solid var(--color-primary);
}

.gender-badge {
  font-size: var(--text-xs);
  padding: 2px 4px;
  border-radius: 3px;
  font-weight: 500;
}

.gender-badge.M {
  background: rgba(24, 144, 255, 0.1);
  color: var(--color-primary);
}

.gender-badge.F {
  background: rgba(245, 34, 45, 0.1);
  color: var(--color-error);
}

.node-name {
  font-weight: 500;
  color: var(--color-neutral-900);
}

.node-generation {
  font-size: var(--text-xs);
  color: var(--color-neutral-500);
  background: var(--color-neutral-100);
  padding: 2px 4px;
  border-radius: 3px;
}

.node-spouses {
  margin-left: var(--space-1);
  display: flex;
  flex-direction: row;
  gap: var(--space-1);
  align-items: center;
}

.spouse-item {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px;
  background: var(--color-neutral-100);
  border-radius: 3px;
  font-size: var(--text-sm);
  color: var(--color-neutral-700);
}

.spouse-name {
  color: #feae58;
}

.node-actions {
  display: flex;
  gap: var(--space-1);
  opacity: 0;
  transition: opacity 0.2s;
}

.node-content:hover .node-actions {
  opacity: 1;
}

/* 子节点容器 */
.node-children {
  margin-left: 20px;
  position: relative;
  padding-left: 0;
}

/* 父节点中心 → 首个子节点顶部的接线（节点行高 28px，中心 14px） */
.node-children::before {
  content: '';
  position: absolute;
  left: -10px;
  top: -14px;
  height: 14px;
  border-left: 1px dashed var(--color-neutral-300);
}

/* 子节点布局容器 */
.children-container {
  position: relative;
}

/* 子节点列表 */
.children-list {
  display: flex;
  flex-direction: column;
}

/* 单个子节点包装器 */
.child-wrapper {
  position: relative;
  margin-left: 10px;
}

/* 横线：从竖线接到子节点展开箭头中心，与节点行中心严格对齐 */
.child-wrapper::before {
  content: '';
  position: absolute;
  left: -20px;
  top: 14px;
  width: 34px;
  height: 0;
  border-top: 1px dashed var(--color-neutral-300);
}

/* 竖线：每个子项自带一段，末项只画到自身中心，自然收口（不用白色遮挡） */
.child-wrapper::after {
  content: '';
  position: absolute;
  left: -20px;
  top: 0;
  bottom: 0;
  border-left: 1px dashed var(--color-neutral-300);
}

.child-wrapper:last-child::after {
  bottom: auto;
  height: 14px;
}

/* 确保配偶部分没有连接线 */
.node-spouses {
  position: relative;
  z-index: 1;
}
</style>