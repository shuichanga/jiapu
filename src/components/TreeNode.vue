<template>
  <div class="tree-node" :class="{ 'is-expanded': isExpanded }">
    <div class="node-content" :style="{ paddingLeft: level * 20 + 'px' }">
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
              :level="0"
              :selected-person-id="selectedPersonId"
              :readonly="readonly"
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
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { ArrowRight, ArrowDown, Plus, User } from '@element-plus/icons-vue'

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
  }
})

const emit = defineEmits(['select', 'add-spouse', 'add-child', 'reorder-children'])

const draggedNode = ref(null)
const draggedIndex = ref(-1)

const isExpanded = ref(props.level < 3) // 默认展开前3层

const isActive = computed(() => {
  return props.selectedPersonId === props.node.id
})

const hasChildren = computed(() => {
  return props.node.children && props.node.children.length > 0
})

const toggleExpand = () => {
  if (hasChildren.value) {
    isExpanded.value = !isExpanded.value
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
  console.log('拖动开始:', { child: child.name, index })
  draggedNode.value = child
  draggedIndex.value = index
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', child.id)
}

// 拖动悬停
const handleDragOver = (event) => {
  console.log('拖动悬停')
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
}

// 拖动放置
const handleDrop = (event, targetChild, targetIndex) => {
  console.log('=== 拖动放置 ===')
  console.log('targetChild:', targetChild)
  console.log('targetIndex:', targetIndex)
  console.log('draggedNode:', draggedNode.value)
  console.log('draggedIndex:', draggedIndex.value)
  console.log('props.node.id:', props.node.id)
  console.log('props.node.name:', props.node.name)
  console.log('props.node.children:', props.node.children)

  event.preventDefault()

  if (!draggedNode.value) {
    console.log('draggedNode is null, ignoring drop')
    draggedIndex.value = -1
    return
  }

  if (draggedIndex.value !== targetIndex) {
    const data = {
      parentId: props.node.id,
      fromIndex: draggedIndex.value,
      toIndex: targetIndex
    }
    console.log('Emitting reorder-children:', data)
    emit('reorder-children', data)
  } else {
    console.log('Same index, no reorder needed')
  }

  draggedNode.value = null
  draggedIndex.value = -1
}

// 监听全局展开/收起事件
const handleExpandAll = () => {
  isExpanded.value = true
}

const handleCollapseAll = () => {
  isExpanded.value = false
}

onMounted(() => {
  document.addEventListener('tree-expand-all', handleExpandAll)
  document.addEventListener('tree-collapse-all', handleCollapseAll)
})

onUnmounted(() => {
  document.removeEventListener('tree-expand-all', handleExpandAll)
  document.removeEventListener('tree-collapse-all', handleCollapseAll)
})
</script>

<style scoped>
.tree-node {
  margin: 2px 0;
}

.node-content {
  display: flex;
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

/* 子节点布局容器 */
.children-container {
  position: relative;
}

/* 垂直虚线 - 只连接到下一层级的最后一个节点 */
.children-container::before {
  content: '';
  position: absolute;
  left: -10px;
  top: 0;
  width: 0;
  border-left: 1px dashed var(--color-neutral-300);
  height: 100%;
  max-height: 100%;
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

/* 水平虚线 - 延伸到成员名称标签 */
.child-wrapper::before {
  content: '';
  position: absolute;
  left: -10px;
  top: 15px;
  width: 10px;
  height: 0;
  border-top: 1px dashed var(--color-neutral-300);
}

/* 最后一个子节点的垂直虚线截断 */
.child-wrapper:last-child::after {
  content: '';
  position: absolute;
  left: -10px;
  top: 15px;
  width: 0;
  border-left: 1px solid white;
  height: calc(100% - 15px);
  background: white;
  z-index: 1;
}

/* 确保配偶部分没有连接线 */
.node-spouses {
  position: relative;
  z-index: 1;
}
</style>