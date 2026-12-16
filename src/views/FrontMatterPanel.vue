<template>
  <div class="fm-panel">
    <!-- 左侧类型导航：八类谱首文页，带条目数 -->
    <aside class="fm-side">
      <div class="fm-side-title">谱首文页</div>
      <button
        v-for="k in kinds"
        :key="k.value"
        type="button"
        class="fm-kind"
        :class="{ active: activeKind === k.value }"
        @click="activeKind = k.value"
      >
        <span>{{ k.label }}</span>
        <span class="fm-count">{{ counts[k.value] || 0 }}</span>
      </button>
    </aside>

    <!-- 右侧条目编辑区 -->
    <section class="fm-main">
      <div class="fm-main-head">
        <span class="fm-main-title">{{ currentLabel }}</span>
        <el-button
          v-if="activeKind !== 'bookinfo'"
          type="primary"
          size="small"
          :disabled="readonly"
          @click="addItem"
        >新增</el-button>
      </div>

      <p class="fm-hint">{{ currentHint }}</p>

      <!-- 族谱信息：书籍元数据单例表单，7 项固定字段 -->
      <div v-if="activeKind === 'bookinfo'" class="fm-bookinfo">
        <label v-for="f in bookFields" :key="f.key" class="fm-field">
          <span>{{ f.label }}</span>
          <el-input
            v-model="bookInfo[f.key]"
            maxlength="200"
            :disabled="readonly"
            :placeholder="f.placeholder"
            @change="saveBook"
          />
        </label>
      </div>

      <!-- 其它谱首文页：多条列表 CRUD -->
      <template v-else>
        <div v-if="!currentItems.length" class="fm-empty">暂无内容，点击右上角「新增」开始</div>

        <div v-for="(item, idx) in currentItems" :key="item.id" class="fm-item">
          <div class="fm-item-head">
            <span class="fm-item-no">{{ idx + 1 }}</span>
            <div class="fm-item-ops">
              <el-button link size="small" :disabled="readonly || idx === 0" @click="move(idx, -1)">上移</el-button>
              <el-button link size="small" :disabled="readonly || idx === currentItems.length - 1" @click="move(idx, 1)">下移</el-button>
              <el-button link type="danger" size="small" :disabled="readonly" @click="remove(item)">删除</el-button>
            </div>
          </div>
          <div class="fm-fields">
            <label class="fm-field">
              <span>标题</span>
              <el-input v-model="item.title" maxlength="120" :disabled="readonly" @change="saveRow(item)" />
            </label>
            <label class="fm-field">
              <span>撰者</span>
              <el-input v-model="item.author" maxlength="120" :disabled="readonly" @change="saveRow(item)" />
            </label>
            <label class="fm-field fm-field-text">
              <span>正文</span>
              <el-input
                v-model="item.text"
                type="textarea"
                :rows="7"
                maxlength="100000"
                :disabled="readonly"
                @change="saveRow(item)"
              />
            </label>
            <div v-if="item.kind === 'xiangzan'" class="fm-phase2">像赞配图：二期（暂不支持上传）</div>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessageBox } from 'element-plus'
import { GenealogyDB } from '../utils/db'

const props = defineProps({
  readonly: { type: Boolean, default: false }
})
const emit = defineEmits(['saved'])

const kinds = [
  { value: 'bookinfo', label: '族谱信息' },
  { value: 'xu', label: '序' },
  { value: 'fanli', label: '凡例' },
  { value: 'enrong', label: '恩荣录' },
  { value: 'xiangzan', label: '像赞' },
  { value: 'jiaxun', label: '族规家训' },
  { value: 'mutu', label: '墓图坟茔' },
  { value: 'postface', label: '跋' }
]
/* 族谱信息 7 项字段：键名与 book_info 列 / 引擎 book 字段对应 */
const bookFields = [
  { key: 'pu', label: '书名' },
  { key: 'spinePu', label: '书背题名', placeholder: '书脊上显示的短题名' },
  { key: 'juan', label: '卷次' },
  { key: 'fang', label: '房支' },
  { key: 'tang', label: '堂号' },
  { key: 'year', label: '纪年' },
  { key: 'coverAuthor', label: '封面作者' }
]
const activeKind = ref('bookinfo')
const items = ref([])
const bookInfo = ref({ pu: '', spinePu: '', juan: '', fang: '', tang: '', year: '', coverAuthor: '' })

const counts = computed(() => {
  const m = {}
  for (const row of items.value) m[row.kind] = (m[row.kind] || 0) + 1
  return m
})
const currentItems = computed(() => items.value.filter(i => i.kind === activeKind.value))
const currentLabel = computed(() => (kinds.find(k => k.value === activeKind.value) || {}).label || '')
const currentHint = computed(() => {
  if (activeKind.value === 'bookinfo') return '书名与卷次用于封面、书脊与版心；留空的字段沿用排版引擎设置项中手输的值'
  if (activeKind.value === 'postface') return '跋为卷末后记，排版时置于正文之后'
  return '标题、撰者、正文按谱首排版；多条时以上移/下移决定先后顺序'
})

function load() {
  items.value = GenealogyDB.getFrontMatters()
  bookInfo.value = GenealogyDB.getBookInfo()
}

async function saveBook() {
  if (props.readonly) return
  GenealogyDB.saveBookInfo(bookInfo.value)
  await persist()
}

async function persist() {
  const ok = await GenealogyDB.saveFile()
  if (ok) emit('saved')
}

async function addItem() {
  if (props.readonly) return
  const title = activeKind.value === 'postface' ? '跋' : currentLabel.value
  GenealogyDB.saveFrontMatter({ kind: activeKind.value, title, author: '', text: '' })
  load()
  await persist()
}

async function saveRow(item) {
  if (props.readonly) return
  GenealogyDB.saveFrontMatter(item)
  await persist()
}

async function move(idx, dir) {
  if (props.readonly) return
  const list = currentItems.value
  const target = idx + dir
  if (target < 0 || target >= list.length) return
  const global = items.value.map(x => x.id)
  const ia = global.indexOf(list[idx].id)
  const ib = global.indexOf(list[target].id)
  ;[global[ia], global[ib]] = [global[ib], global[ia]]
  GenealogyDB.reorderFrontMatter(global)
  load()
  await persist()
}

async function remove(item) {
  if (props.readonly) return
  try {
    await ElMessageBox.confirm(`删除「${item.title || currentLabel.value}」？`, '确认删除', { type: 'warning' })
  } catch { return }
  GenealogyDB.deleteFrontMatter(item.id)
  load()
  await persist()
}

onMounted(load)
defineExpose({ load })
</script>

<style scoped>
.fm-panel {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 420px;
  gap: var(--space-4);
}

.fm-side {
  width: 150px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-3);
  background: var(--color-neutral-50);
  border-radius: var(--border-radius-md, 8px);
  border: 1px solid var(--color-neutral-200);
}

.fm-side-title {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-neutral-700);
  padding: var(--space-2);
}

.fm-kind {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: var(--space-2) var(--space-3);
  border: none;
  border-radius: var(--border-radius-md, 8px);
  background: transparent;
  color: var(--color-neutral-700);
  font-size: var(--text-sm);
  cursor: pointer;
  text-align: left;
}

.fm-kind:hover {
  background: var(--color-neutral-100);
}

.fm-kind.active {
  background: var(--color-primary);
  color: #fff;
}

.fm-count {
  font-size: 12px;
  opacity: 0.8;
}

.fm-main {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding-right: var(--space-1);
}

.fm-main-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-2);
}

.fm-main-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--color-neutral-900);
}

.fm-hint {
  margin: 0 0 var(--space-4);
  font-size: var(--text-sm);
  color: var(--color-neutral-600);
  line-height: 1.6;
}

/* 族谱信息单例表单：卡片包裹，字段两列网格排布 */
.fm-bookinfo {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4) var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--color-neutral-200);
  border-radius: var(--border-radius-md, 8px);
  background: var(--color-surface-solid, #fff);
}

@media (max-width: 700px) {
  .fm-bookinfo {
    grid-template-columns: 1fr;
  }
}

.fm-empty {
  padding: var(--space-6);
  text-align: center;
  font-size: var(--text-sm);
  color: var(--color-neutral-500);
  border: 1px dashed var(--color-neutral-300);
  border-radius: var(--border-radius-md, 8px);
}

.fm-item {
  padding: var(--space-4);
  margin-bottom: var(--space-3);
  border: 1px solid var(--color-neutral-200);
  border-radius: var(--border-radius-md, 8px);
  background: var(--color-surface-solid, #fff);
}

.fm-item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-3);
}

.fm-item-no {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-neutral-600);
}

.fm-item-ops {
  display: flex;
  gap: var(--space-1);
}

.fm-fields {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.fm-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.fm-field > span {
  font-size: var(--text-sm);
  color: var(--color-neutral-600);
}

.fm-phase2 {
  font-size: var(--text-sm);
  color: var(--color-neutral-400);
}
</style>
