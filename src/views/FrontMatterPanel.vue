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

      <p class="fm-hint">
        {{ currentHint }}
        <el-button
          v-if="activeKind === 'xiangzan'"
          link
          type="primary"
          size="small"
          class="fm-hint-demo"
          @click="showDemo = true"
        >效果示意</el-button>
      </p>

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
            <!-- 像赞配图：一人一图，重复上传替换旧图；排版只取这一张，本地文件夹 + 导出内嵌 .db 双轨 -->
            <div v-if="item.kind === 'xiangzan'" class="fm-images">
              <span class="fm-images-label">画像</span>
              <div class="fm-images-list">
                <div v-if="firstImage(item)" class="fm-image-thumb">
                  <img :src="firstImage(item)" alt="画像预览" />
                  <button
                    v-if="!readonly"
                    type="button"
                    class="fm-image-del"
                    title="移除画像"
                    @click="removeImage(item)"
                  >×</button>
                </div>
                <label v-if="!readonly" class="fm-image-add" :title="firstImage(item) ? '替换画像（自动压缩）' : '上传画像（自动压缩）'">
                  <span>＋</span>
                  <input type="file" accept="image/*" @change="onImagePicked($event, item)" />
                </label>
              </div>
              <p class="fm-images-tip">每人仅 1 张画像，重复上传会替换旧图。画像按 3:4 竖幅双线框填充，建议上传 3:4（如 1050×1400）竖幅照，比例不符会按居中裁切；自动压缩并随 .db 导出保留</p>
            </div>
          </div>
        </div>
      </template>
    </section>

    <!-- 像赞效果示意：静态效果图，非实时预览；点击图片可放大、滚轮缩放 -->
    <el-dialog v-model="showDemo" title="像赞页排版效果示意" width="640px" align-center>
      <div class="fm-demo">
        <el-image
          src="/images/xiangzan-demo.png"
          :preview-src-list="['/images/xiangzan-demo.png']"
          fit="contain"
          class="fm-demo-image"
          preview-teleported
        >
          <template #placeholder><div class="fm-demo-loading">加载中…</div></template>
        </el-image>
        <p class="fm-demo-note">
          示意图（非实时预览，点击图片可放大、滚轮缩放）：标题横排在上，画像置于 3:4 双线框内填充，赞文竖排在下，落款在左下。
          画像为占位示意；实际排版取每人第 1 张上传图。字号与版式随排版设置变化。
        </p>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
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
/* 像赞图预览：{ [文页id]: [dataURL,...] }，从 images 字段存的相对路径异步读出 */
const imagePreviews = ref({})
/* 像赞效果示意弹窗开关（静态效果图，非实时预览） */
const showDemo = ref(false)

function parsePaths(raw) {
  if (!raw) return []
  const s = String(raw).trim()
  if (!s) return []
  try {
    const v = JSON.parse(s)
    if (Array.isArray(v)) return v.filter(x => typeof x === 'string' && x)
    if (typeof v === 'string' && v) return [v]
  } catch (e) { /* 单路径 */ }
  return [s]
}

async function loadImagePreviews() {
  const result = {}
  for (const it of items.value) {
    if (it.kind !== 'xiangzan' || !it.images) continue
    const paths = parsePaths(it.images)
    if (!paths.length) continue
    /* 单图模式：排版只取第一张，预览也只读第一张；历史遗留的多张不主动删除 */
    try {
      const dataUrl = await GenealogyDB.getPhoto(paths[0])
      if (dataUrl) result[it.id] = [dataUrl]
    } catch (e) { /* 读不到跳过 */ }
  }
  imagePreviews.value = result
}

function firstImage(item) {
  return (imagePreviews.value[item.id] || [])[0] || ''
}

const counts = computed(() => {
  const m = {}
  for (const row of items.value) m[row.kind] = (m[row.kind] || 0) + 1
  return m
})
const currentItems = computed(() => items.value.filter(i => i.kind === activeKind.value))
const currentLabel = computed(() => (kinds.find(k => k.value === activeKind.value) || {}).label || '')
const currentHint = computed(() => {
  if (activeKind.value === 'bookinfo') return '书名与卷次用于封面、书脊与版心；留空的字段沿用排版引擎设置项中手输的值'
  if (activeKind.value === 'xiangzan') return '像赞按「人」录入：标题即像名、正文即赞文（回车分段）、撰者即落款；每人仅 1 张画像，排版时一人一页'
  if (activeKind.value === 'postface') return '跋为卷末后记，排版时置于正文之后'
  return '标题、撰者、正文按谱首排版；多条时以上移/下移决定先后顺序'
})

function load() {
  items.value = GenealogyDB.getFrontMatters()
  bookInfo.value = GenealogyDB.getBookInfo()
  loadImagePreviews()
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

/* 读文件 → canvas 等比压缩（长边 1400px，JPEG 0.85）→ dataURL */
function compressImage(file, maxSide = 1400) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('图片解码失败'))
      img.onload = () => {
        let w = img.width, h = img.height
        const scale = Math.min(1, maxSide / Math.max(w, h))
        w = Math.max(1, Math.round(w * scale))
        h = Math.max(1, Math.round(h * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

async function onImagePicked(event, item) {
  if (props.readonly) return
  const file = event.target.files && event.target.files[0]
  event.target.value = ''
  if (!file) return
  try {
    const dataUrl = await compressImage(file)
    const ts = Date.now()
    const safeId = String(item.id).replace(/[^a-zA-Z0-9_-]/g, '_')
    const fileName = `xiangzan_${safeId}_${ts}.jpg`
    /* 以「像赞_<文页id>」为目录名，走与人员照片相同的双轨机制 */
    const path = await GenealogyDB.savePhoto(fileName, dataUrl, `像赞_${safeId}`)
    /* 单图模式：新图替换旧图（含历史遗留的多张），排版也只认这一张 */
    const oldPaths = parsePaths(item.images).filter(p => p !== path)
    item.images = JSON.stringify([path])
    GenealogyDB.saveFrontMatter(item)
    for (const p of oldPaths) {
      try { await GenealogyDB.deletePhoto(p) } catch (e) { /* 删不掉忽略 */ }
    }
    await persist()
    await loadImagePreviews()
    ElMessage.success(oldPaths.length ? '画像已替换（像赞仅用一张）' : '画像已上传')
  } catch (e) {
    ElMessage.error('画像上传失败：' + (e?.message || e))
  }
}

async function removeImage(item) {
  if (props.readonly) return
  const paths = parsePaths(item.images)
  if (!paths.length) return
  try {
    await ElMessageBox.confirm('移除这张画像？', '确认', { type: 'warning' })
  } catch { return }
  /* 单图模式：清空该像赞的全部画像（含历史遗留的多张） */
  item.images = null
  GenealogyDB.saveFrontMatter(item)
  for (const p of paths) {
    try { await GenealogyDB.deletePhoto(p) } catch (e) { /* 删不掉忽略 */ }
  }
  await persist()
  await loadImagePreviews()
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

/* 谱首文页：与全站古籍书页一致，宣纸底 + 纤维 + 赭石界行 */
.fm-side {
  position: relative;
  width: 150px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-3);
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber),
    repeating-linear-gradient(90deg, transparent 0 28px, rgba(160, 138, 108, .028) 28px 29px);
  background-blend-mode: multiply, normal;
  border-radius: 2px;
  box-shadow: 0 2px 4px rgba(74, 58, 38, .06), 0 14px 30px -14px rgba(74, 58, 38, .22);
}

.fm-side::before,
.fm-bookinfo::before,
.fm-item::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(90deg, rgba(196, 148, 100, .42), rgba(196, 148, 100, .12) 45%, transparent 80%);
  pointer-events: none;
}

.fm-side-title {
  font-size: var(--text-sm);
  font-weight: 600;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  color: var(--color-ink);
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
  background: rgba(196, 148, 100, .14);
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
  font-size: var(--text-lg);
  font-weight: 600;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  color: var(--color-ink);
}

/* 标题前朱砂小签，与全站章节标题一致 */
.fm-main-title::before {
  content: "";
  display: inline-block;
  width: 5px;
  height: 18px;
  margin-right: 10px;
  background: var(--color-cinnabar);
  border-radius: 1px;
  vertical-align: -2px;
}

.fm-hint {
  margin: 0 0 var(--space-4);
  font-size: var(--text-sm);
  color: var(--color-ink-soft);
  line-height: 1.6;
}

/* 族谱信息单例表单：宣纸书页卡片，字段两列网格排布 */
.fm-bookinfo {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4) var(--space-3);
  padding: var(--space-4);
  border-radius: 2px;
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber),
    repeating-linear-gradient(90deg, transparent 0 28px, rgba(160, 138, 108, .028) 28px 29px);
  background-blend-mode: multiply, normal;
  box-shadow: 0 2px 4px rgba(74, 58, 38, .06), 0 14px 30px -14px rgba(74, 58, 38, .22);
}

/* 窄屏：左侧类型栏改顶部横向标签条，让编辑区占满宽度 */
@media (max-width: 700px) {
  .fm-panel {
    flex-direction: column;
    gap: var(--space-3);
  }
  .fm-side {
    width: 100%;
    flex-direction: row;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-2);
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-mask-image: linear-gradient(90deg, #000 0 92%, transparent 100%);
    mask-image: linear-gradient(90deg, #000 0 92%, transparent 100%);
  }
  .fm-side::-webkit-scrollbar { display: none; }
  .fm-side-title { display: none; }
  .fm-kind {
    width: auto;
    flex: 0 0 auto;
    gap: var(--space-2);
    min-height: 40px;
    padding: var(--space-2) var(--space-3);
    white-space: nowrap;
    border-radius: 2px;
  }
  .fm-bookinfo {
    grid-template-columns: 1fr;
  }
  .fm-main {
    padding-right: 0;
  }
}

.fm-empty {
  padding: var(--space-6);
  text-align: center;
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
  border: 1px dashed rgba(196, 148, 100, .45);
  border-radius: 2px;
  background: var(--color-paper);
}

.fm-item {
  position: relative;
  padding: var(--space-4);
  margin-bottom: var(--space-3);
  border-radius: 2px;
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber),
    repeating-linear-gradient(90deg, transparent 0 28px, rgba(160, 138, 108, .028) 28px 29px);
  background-blend-mode: multiply, normal;
  box-shadow: 0 2px 4px rgba(74, 58, 38, .06), 0 14px 30px -14px rgba(74, 58, 38, .22);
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

/* 像赞配图 */
.fm-images {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.fm-images-label {
  font-size: var(--text-sm);
  color: var(--color-neutral-600);
}

.fm-images-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  align-items: flex-start;
}

.fm-image-thumb {
  position: relative;
  width: 72px;
  height: 96px;
  border: 1px solid var(--color-neutral-200);
  border-radius: 6px;
  overflow: hidden;
  background: var(--color-neutral-50);
}

.fm-image-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.fm-image-del {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 18px;
  height: 18px;
  line-height: 16px;
  text-align: center;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 14px;
  cursor: pointer;
}

.fm-image-add {
  width: 72px;
  height: 96px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed var(--color-neutral-300);
  border-radius: 6px;
  color: var(--color-neutral-400);
  font-size: 24px;
  cursor: pointer;
  transition: border-color 0.18s, color 0.18s;
}

.fm-image-add:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.fm-image-add input {
  display: none;
}

.fm-images-tip {
  margin: 0;
  font-size: 12px;
  color: var(--color-neutral-400);
  line-height: 1.6;
}

/* 像赞效果示意：提示行内按钮 + 弹窗预览 */
.fm-hint-demo {
  margin-left: 6px;
  vertical-align: baseline;
  font-size: var(--text-sm);
}
.fm-demo {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.fm-demo-image {
  width: min(100%, 480px);
  height: min(70vh, 620px);
  border: 1px solid var(--color-neutral-200);
  border-radius: 4px;
  cursor: zoom-in;
  background: var(--color-neutral-100);
}
.fm-demo-loading {
  width: 100%; height: 100%;
  display: flex; align-items: center; justify-content: center;
  color: var(--color-neutral-400); font-size: 13px;
}
.fm-demo-note {
  margin: 0;
  font-size: 12px;
  color: var(--color-neutral-500);
  line-height: 1.7;
  text-align: center;
}
</style>
