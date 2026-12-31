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
        <el-button :type="searchVisible ? 'primary' : 'default'" size="small" @click="toggleSearch">
          <el-icon><Search /></el-icon>
          搜索
        </el-button>
      </div>

      <!-- 悬浮搜索面板：锚定头部底边（分界线下方），不挤占按钮位，选中结果后自动收起 -->
      <transition name="search-pop">
        <div v-if="searchVisible" class="search-float">
          <el-autocomplete
            ref="searchInputRef"
            v-model="searchKeyword"
            class="tree-search"
            size="small"
            clearable
            :trigger-on-focus="false"
            :fetch-suggestions="querySearch"
            placeholder="谱名/名讳/字/号/字辈，回车或点选定位"
            @select="handleSearchSelect"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
            <template #default="{ item }">
              <div class="search-item">
                <span class="search-item-name">{{ item.name }}</span>
                <span class="search-item-meta">第{{ item.generation }}代<template v-if="item.father_name"> · {{ item.father_name }}之子</template></span>
                <span v-if="item.matchLabel !== '谱名'" class="search-item-field">{{ item.matchLabel }}：{{ item.matchText }}</span>
              </div>
            </template>
          </el-autocomplete>
          <el-button size="small" circle @click="toggleSearch" aria-label="关闭搜索">
            <el-icon><Close /></el-icon>
          </el-button>
        </div>
      </transition>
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
import { ref, reactive, watch, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { FolderOpened, ArrowDown, Plus, Calendar, Search, Close } from '@element-plus/icons-vue'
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

/* ============ 搜索定位 ============
 * 头部「搜索」按钮唤出悬浮面板（不挤占按钮位）。el-autocomplete 输入即查，千级数据内存过滤无压力。
 * 选中后：展开祖先链（写入共享 expandCtx）→ 设为选中人员 → 滚动到节点 → 收起面板。
 * 配偶不在树干上：定位其挂载节点并选中配偶本人。 */
const searchKeyword = ref('')
const searchVisible = ref(false)
const searchInputRef = ref(null)

const toggleSearch = () => {
  searchVisible.value = !searchVisible.value
  if (searchVisible.value) {
    nextTick(() => searchInputRef.value?.focus())
  } else {
    searchKeyword.value = ''
  }
}

const querySearch = (queryString, cb) => {
  const kw = String(queryString || '').trim()
  if (!kw) { cb([]); return }
  const results = GenealogyDB.searchPersons(kw).map(p => ({
    ...p,
    matchText: String(p[p.matchField] || '').slice(0, 14),
    value: `${p.name}${p.father_name ? `（${p.father_name}之子）` : ''}`
  }))
  cb(results)
}

/* DFS 找到目标节点及其祖先路径（path 为祖先链，不含目标本身） */
const findNodeWithPath = (pred) => {
  const dfs = (n, path) => {
    if (pred(n)) return { node: n, path }
    for (const c of n.children || []) {
      const r = dfs(c, [...path, n])
      if (r) return r
    }
    return null
  }
  for (const root of treeData.value) {
    const r = dfs(root, [])
    if (r) return r
  }
  return null
}

const scrollToNode = (id) => {
  nextTick(() => {
    const el = treeContainer.value?.querySelector(`[data-person-id="${CSS.escape(String(id))}"]`)
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  })
}

const locateInTree = (person) => {
  const pid = String(person.id)
  const hit = findNodeWithPath(n => String(n.id) === pid)
  if (hit) {
    /* 展开全部祖先（显式展开优先于全局收起模式），目标节点与父级同屏可见 */
    hit.path.forEach(n => expandCtx.map.set(n.id, true))
    selectedPersonId.value = hit.node.id
    emit('select', hit.node)
    scrollToNode(hit.node.id)
    return
  }
  /* 树干没找到：尝试按配偶定位（挂在配偶所在节点） */
  const spouseHit = findNodeWithPath(n => (n.spouses || []).some(s => String(s.id) === pid))
  if (spouseHit) {
    spouseHit.path.forEach(n => expandCtx.map.set(n.id, true))
    const node = spouseHit.node
    const spouse = (node.spouses || []).find(s => String(s.id) === pid)
    selectedPersonId.value = node.id
    emit('select', spouse)
    scrollToNode(node.id)
    return
  }
  ElMessage.warning(`「${person.name}」不在当前族谱树中（可能未挂接父母关系）`)
}

const handleSearchSelect = (item) => {
  if (!item || item.id == null) return
  locateInTree(item)
  searchVisible.value = false
  searchKeyword.value = ''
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
  position: relative;   /* 悬浮搜索面板的定位上下文 */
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
  position: relative;   /* 悬浮搜索面板的定位上下文：面板锚定头部分界线下方 */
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

/* 搜索按钮唤出的悬浮面板：贴头部下方右对齐，不挤占按钮位 */
/* 搜索按钮唤出的悬浮面板：top 以头部底边（含分界线）为基准，头部换行变高也不压线 */
.search-float {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px;
  background: var(--color-paper);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
  border: 1px solid rgba(196, 148, 100, .45);
  border-radius: 6px;
  box-shadow: 0 8px 24px rgba(74, 58, 38, .2);
}

.tree-search {
  width: 280px;
}

.search-pop-enter-active,
.search-pop-leave-active {
  transition: opacity .15s ease, transform .15s ease;
}

.search-pop-enter-from,
.search-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.search-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  overflow: hidden;
  white-space: nowrap;
}

.search-item-name {
  font-weight: 500;
  flex-shrink: 0;
}

.search-item-meta {
  color: var(--color-neutral-500);
  font-size: 12px;
  flex-shrink: 0;
}

.search-item-field {
  color: #b48a5a;
  font-size: 12px;
  margin-left: auto;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (max-width: 640px) {
  .search-float {
    left: var(--space-2);
    right: var(--space-2);
  }
  .tree-search { flex: 1; min-width: 0; }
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
