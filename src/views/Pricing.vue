<script setup>
import { computed, ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Check } from '@element-plus/icons-vue'
import { siteConfig, env } from '../utils/siteConfig'

const router = useRouter()

/* 套餐数据：优先拉服务端生效价（/api/pay/plans，后台改价即时反映），
 * 服务端不可用时回退本地默认价。features 为本地文案，服务端只下发价格/名称/描述。 */
const fallbackPlans = [
  {
    id: 'count',
    name: '打印次数包',
    price: '9.90',
    desc: '不限期，每次打印/导出扣一次',
    count: 10,
    features: ['10 次打印 / PDF 导出', '不限期使用', '全部体例与纸型支持']
  },
  {
    id: 'month',
    name: '月度会员',
    price: '12.90',
    desc: '30 天内不限次排版打印',
    features: ['30 天不限次打印导出', '单次授权全部功能', '适合短期修谱']
  },
  {
    id: 'year',
    name: '年度会员',
    price: '29.90',
    desc: '一年内不限次排版打印，适合多卷编修',
    features: ['月度会员全部功能', '一年内不限次打印导出', '新功能优先体验'],
    recommended: true
  },
  {
    id: 'forever',
    name: '永久授权',
    price: '99.00',
    desc: '一次购买，永久使用全部打印功能',
    features: ['年度会员全部功能', '永久有效', '专属客服支持']
  }
]
const plans = ref(fallbackPlans)

onMounted(async () => {
  if (!env.apiBase) return
  try {
    const res = await fetch(env.apiBase + '/api/pay/plans')
    if (!res.ok) return
    const data = await res.json()
    if (!Array.isArray(data.plans)) return
    const byId = Object.fromEntries(data.plans.map(p => [p.id, p]))
    plans.value = fallbackPlans.map(p => {
      const s = byId[p.id]
      if (!s) return p
      return { ...p, name: s.name || p.name, price: s.price, desc: s.desc || p.desc, count: s.count != null ? s.count : p.count }
    })
  } catch { /* 服务端不可用回退默认价 */ }
})

/* 次数包的特性文案随生效次数变化 */
function featuresFor(plan) {
  if (plan.id === 'count') return [`${plan.count} 次打印 / PDF 导出`, '不限期使用', '全部体例与纸型支持']
  return plan.features
}

const hint = computed(() => siteConfig.pay.hint)

function goPay(plan) {
  router.push({ path: '/pay', query: { plan: plan.id } })
}

/* ============ 样式预览区 ============
 * 图片放在 public/images/Pre/ 下，优先读该目录的 manifest.json 清单：
 *   { "欧式": [ { "file": "欧式-世系示例-1.jpg", "caption": "欧式 · 世系图示例" },
 *               "欧式-装订效果-2.jpg" ], ... }
 * 清单项可为字符串（文件名）或 { file, caption }；caption 省略时从文件名
 * 「体列-说明-排序.ext」解析。清单缺失/未列出的版式，回退到旧的
 * 「体列-序号.ext」逐个探测，以兼容已有图片。 */
const previewStyles = ['封面目录', '欧式', '苏式', '现代', '牒记', '世系图', '吊线图']
const previewBase = '/images/Pre/'
const manifestUrl = previewBase + 'manifest.json'
const previewImages = reactive({})   // 版式 → [{ url, caption }]
const activeStyle = ref(previewStyles[0])
const activeIndex = ref(0)
const activeImages = computed(() => previewImages[activeStyle.value] || [])
const currentImage = computed(() => activeImages.value[activeIndex.value]?.url || '')
const currentCaption = computed(() => activeImages.value[activeIndex.value]?.caption || '')
const hasPreview = computed(() => activeImages.value.length > 0)

/* 从文件名解析说明：体列-说明-排序.ext → 说明（兼容全角横杠） */
function captionFromFileName(file) {
  const name = String(file).split('/').pop().replace(/\.[^.]+$/, '')
  const parts = name.split(/[-－—]/).map(s => s.trim()).filter(Boolean)
  if (parts.length >= 3) return parts.slice(1, -1).join(' ')
  return ''
}

const probeImage = (url) => new Promise(resolve => {
  const img = new Image()
  img.onload = () => resolve(true)
  img.onerror = () => resolve(false)
  img.src = url
})

/* 旧命名兜底：按「体列-序号.ext」探测连续图片，最多 20 张 */
const probeStyleImages = async (style) => {
  const found = []
  for (let n = 1; n <= 20; n++) {
    let hit = null
    for (const ext of ['png', 'jpg', 'webp']) {
      const url = `${previewBase}${style}-${n}.${ext}`
      if (await probeImage(url)) { hit = url; break }
    }
    if (!hit) break
    found.push({ url: hit, caption: captionFromFileName(hit) })
  }
  previewImages[style] = found
}

/* 清单项 → { url, caption } */
function entryToImage(style, entry) {
  const file = typeof entry === 'string' ? entry : entry?.file
  if (!file) return null
  const caption = (typeof entry === 'object' && entry.caption) || captionFromFileName(file)
  return { url: previewBase + encodeURI(file), caption }
}

/* 加载：读清单，清单里列出的版式按清单顺序；未列出的仍探测旧命名 */
async function loadPreviews() {
  let manifest = null
  try {
    const res = await fetch(manifestUrl, { cache: 'no-cache' })
    if (res.ok) manifest = await res.json()
  } catch { /* 无清单回退探测 */ }

  await Promise.all(previewStyles.map(style => {
    const list = manifest && Array.isArray(manifest[style]) ? manifest[style] : null
    if (list?.length) {
      previewImages[style] = list.map(entry => entryToImage(style, entry)).filter(Boolean)
      return Promise.resolve()
    }
    return probeStyleImages(style)
  }))
}

onMounted(loadPreviews)

function selectStyle(style) {
  if (activeStyle.value === style) return
  activeStyle.value = style
  activeIndex.value = 0
}

function switchImage(step) {
  const len = activeImages.value.length
  if (len <= 1) return
  activeIndex.value = (activeIndex.value + step + len) % len
}
</script>

<template>
  <main class="pricing-page">
    <header class="pricing-header">
      <h1>族谱打印服务</h1>
      <p class="pricing-sub">专业排版引擎 · 四种体例 · 两种图谱 · 浏览器直接打印导出 PDF</p>
      <p v-if="hint" class="pricing-hint">{{ hint }}</p>
    </header>

    <section class="plan-grid" aria-label="服务套餐">
      <article
        v-for="plan in plans"
        :key="plan.id"
        class="plan-card"
        :class="{ recommended: plan.recommended }"
      >
        <span v-if="plan.recommended" class="plan-badge">推荐</span>
        <h2>{{ plan.name }}</h2>
        <p class="plan-price"><span class="currency">¥</span><span class="amount">{{ plan.price }}</span></p>
        <p class="plan-desc">{{ plan.desc }}</p>
        <ul class="plan-features">
          <li v-for="f in featuresFor(plan)" :key="f">
            <el-icon><Check /></el-icon>
            <span>{{ f }}</span>
          </li>
        </ul>
        <el-button type="primary" class="plan-buy" @click="goPay(plan)">立即购买</el-button>
      </article>
    </section>

    <section class="preview-section" aria-label="版式样式预览">
      <nav class="style-tabs" aria-label="选择版式">
        <button
          v-for="style in previewStyles"
          :key="style"
          type="button"
          class="style-tab"
          :class="{ active: activeStyle === style }"
          :aria-pressed="activeStyle === style"
          @click="selectStyle(style)"
        >{{ style }}</button>
      </nav>

      <div class="preview-stage">
        <div class="stage-frame">
          <Transition name="preview-fade" mode="out-in">
            <img v-if="hasPreview" :key="currentImage" :src="currentImage" :alt="activeStyle + ' 预览图'" class="stage-image" />
            <div v-else :key="'placeholder-' + activeStyle" class="stage-placeholder">
              <svg width="46" height="46" viewBox="0 0 46 46" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
                <rect x="5" y="9" width="36" height="28" rx="3" />
                <circle cx="15" cy="18" r="3" />
                <path d="M9 33l9-9 6 6 5-5 8 8" />
              </svg>
              <span class="placeholder-title">{{ activeStyle }} · 预览图待补充</span>
              <span class="placeholder-sub">将图片放到 /images/Pre/，并在 manifest.json 中登记</span>
            </div>
          </Transition>
          <span v-if="hasPreview && activeImages.length > 1" class="stage-counter">{{ activeIndex + 1 }} / {{ activeImages.length }}</span>

          <div v-if="hasPreview && currentCaption" class="stage-caption">{{ currentCaption }}</div>

          <button type="button" class="stage-arrow arrow-prev" aria-label="上一张" :disabled="!hasPreview || activeImages.length <= 1" @click="switchImage(-1)">‹</button>
          <button type="button" class="stage-arrow arrow-next" aria-label="下一张" :disabled="!hasPreview || activeImages.length <= 1" @click="switchImage(1)">›</button>
        </div>
      </div>

      <div v-if="hasPreview && activeImages.length > 1" class="preview-thumbs" aria-label="缩略图导航">
        <button
          v-for="(item, i) in activeImages"
          :key="item.url"
          type="button"
          class="thumb"
          :class="{ active: i === activeIndex }"
          :aria-label="'第 ' + (i + 1) + ' 张'"
          @click="activeIndex = i"
        ><img :src="item.url" :alt="activeStyle + ' 第 ' + (i + 1) + ' 张'" /></button>
      </div>
    </section>

    <section class="service-note">
      <h3>服务说明</h3>
      <p>购买后登录即可使用族谱排版打印功能，支付成功自动开通对应权限。支持四种排版体例、两种图谱版式，可选 A4 / 大16开 / 正16开三种纸型与单页平装、筒子页线装两种装订方式。打印通过浏览器完成，可选择"另存为 PDF"导出文件。如有疑问请联系站长。</p>
    </section>
  </main>
</template>

<style scoped>
.pricing-page {
  max-width: 1100px;
  margin: 0 auto;
  padding: var(--space-8) var(--space-6) var(--space-8);
}

.pricing-header {
  text-align: center;
  margin-bottom: var(--space-8);
}

.pricing-header h1 {
  font-size: 32px;
  font-weight: 600;
  color: #111827;
  margin: 0 0 var(--space-3);
}

.pricing-sub {
  font-size: 16px;
  color: #6b7280;
  margin: 0;
}

.pricing-hint {
  margin: var(--space-4) auto 0;
  padding: var(--space-2) var(--space-4);
  display: inline-block;
  background: rgba(196, 148, 100, .12);
  color: var(--color-primary);
  border: 1px solid rgba(196, 148, 100, .3);
  border-radius: 2px;
  font-size: 14px;
}

.plan-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-6);
}

.plan-card {
  position: relative;
  background: var(--color-surface-glass);
  border: none;
  border-radius: 2px;
  padding: var(--space-6);
  box-shadow: 0 2px 4px rgba(74, 58, 38, .06), 0 14px 30px -14px rgba(74, 58, 38, .22);
  display: flex;
  flex-direction: column;
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
}

/* 悬停动效：轻微上浮 + 阴影加深，如掀动一页纸 */
.plan-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 8px rgba(74, 58, 38, .08), 0 20px 36px -14px rgba(74, 58, 38, .28);
}

.plan-card.recommended {
  border-color: rgba(166, 58, 46, .45);
}

/* 尊重系统"减少动态效果"设置 */
@media (prefers-reduced-motion: reduce) {
  .plan-card { transition: none; }
  .plan-card:hover { transform: none; }
}

.plan-badge {
  position: absolute;
  top: calc(-1 * var(--space-3));
  right: var(--space-6);
  background: var(--color-cinnabar);
  color: #ffffff;
  font-size: 12px;
  letter-spacing: .08em;
  padding: var(--space-1) var(--space-3);
  border-radius: 2px;
  box-shadow: 0 2px 8px rgba(166, 58, 46, .28);
}

.plan-card h2 {
  font-size: 20px;
  font-weight: 600;
  color: var(--color-ink);
  margin: 0 0 var(--space-3);
}

.plan-price {
  margin: 0 0 var(--space-2);
  color: var(--color-ink);
}

.plan-price .currency {
  font-size: 16px;
  vertical-align: top;
}

.plan-price .amount {
  font-size: 32px;
  font-weight: 600;
}

.plan-desc {
  font-size: 14px;
  color: #6b7280;
  margin: 0 0 var(--space-5);
}

.plan-features {
  list-style: none;
  padding: 0;
  margin: 0 0 var(--space-6);
  flex: 1;
}

.plan-features li {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: 14px;
  color: #374151;
  padding: var(--space-1) 0;
}

.plan-features .el-icon {
  color: var(--color-primary);
}

.plan-buy {
  width: 100%;
}

.preview-section {
  margin-top: var(--space-8);
  background: var(--color-surface-glass);
  border: none;
  border-radius: 2px;
  padding: var(--space-6);
}

.style-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
}

.style-tab {
  flex: 1 1 120px;
  min-width: 96px;
  padding: var(--space-2) var(--space-3);
  font-size: 14px;
  color: #4b5563;
  background: var(--color-neutral-100);
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s, color 0.2s, border-color 0.2s;
}

.style-tab:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.style-tab.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #ffffff;
  font-weight: 600;
}

/* 与样式切换菜单等宽：两者同为 .preview-section 内容区，宽度自然一致 */
.preview-stage {
  width: 100%;
}

/* 高度由图片实际比例撑开，不再固定宽高比 */
.stage-frame {
  position: relative;
  width: 100%;
  min-width: 0;
  border: 1px solid rgba(196, 148, 100, .35);
  border-radius: 2px;
  background: var(--color-paper);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 切换箭头悬浮在预览图左右两侧，默认隐藏，悬停预览区时淡入 */
.stage-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid #e5e7eb;
  background: var(--color-surface-solid);
  color: #4b5563;
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s, border-color 0.2s, color 0.2s;
}

.arrow-prev { left: var(--space-3); }
.arrow-next { right: var(--space-3); }

.stage-frame:hover .stage-arrow:not(:disabled) {
  opacity: 0.95;
  pointer-events: auto;
}

.stage-arrow:hover:not(:disabled) {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.stage-arrow:disabled {
  cursor: not-allowed;
}

/* 触屏设备无 hover：禁用箭头保持可见但半透明，避免无法操作 */
@media (hover: none) {
  .stage-arrow:not(:disabled) {
    opacity: 0.9;
    pointer-events: auto;
  }
  .stage-arrow:disabled {
    opacity: 0.35;
  }
}

/* 图片按原始比例缩放：宽度铺满、高度自适应 */
.stage-image {
  width: 100%;
  height: auto;
  display: block;
}

/* 无图占位符给一个最小高度，避免塌陷 */
.stage-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  color: #9ca3af;
  padding: var(--space-8) var(--space-4);
  min-height: 200px;
  text-align: center;
}

.placeholder-title {
  font-size: 14px;
  color: #6b7280;
}

.placeholder-sub {
  font-size: 12px;
  color: #9ca3af;
  word-break: break-all;
}

.stage-counter {
  position: absolute;
  right: var(--space-3);
  bottom: var(--space-3);
  background: rgba(0, 0, 0, 0.55);
  color: #ffffff;
  font-size: 12px;
  padding: 2px 10px;
  border-radius: 12px;
  z-index: 3;
}

/* 说明浮层：默认隐藏，悬停图片时淡入，不遮挡常驻的计数徽标 */
.stage-caption {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1;
  padding: var(--space-3) var(--space-4);
  background: rgba(0, 0, 0, 0.58);
  color: #ffffff;
  font-size: 13px;
  line-height: 1.5;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}

.stage-frame:hover .stage-caption {
  opacity: 1;
}

/* 触屏设备无 hover：说明常显 */
@media (hover: none) {
  .stage-caption {
    opacity: 1;
  }
}

.preview-thumbs {
  display: flex;
  justify-content: center;
  gap: var(--space-2);
  margin-top: var(--space-3);
  flex-wrap: wrap;
}

.thumb {
  width: 64px;
  height: 44px;
  padding: 2px;
  border: 2px solid transparent;
  border-radius: 6px;
  background: var(--color-neutral-100);
  cursor: pointer;
  overflow: hidden;
}

.thumb.active {
  border-color: var(--color-primary);
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.preview-fade-enter-active,
.preview-fade-leave-active {
  transition: opacity 0.22s ease;
}

.preview-fade-enter-from,
.preview-fade-leave-to {
  opacity: 0;
}

.service-note {
  position: relative;
  margin-top: var(--space-8);
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber),
    repeating-linear-gradient(90deg, transparent 0 28px, rgba(160, 138, 108, .028) 28px 29px);
  background-blend-mode: multiply, normal;
  border-radius: 2px;
  padding: var(--space-6);
  box-shadow: 0 2px 4px rgba(74, 58, 38, .06), 0 14px 30px -14px rgba(74, 58, 38, .22);
}
.service-note::before {
  content: "";
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 2px;
  background: linear-gradient(90deg, rgba(196, 148, 100, .42), rgba(196, 148, 100, .12) 45%, transparent 80%);
  pointer-events: none;
}

.service-note h3 {
  font-size: 16px;
  font-weight: 600;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  color: var(--color-ink);
  margin: 0 0 var(--space-3);
}

.service-note p {
  font-size: 14px;
  line-height: 1.7;
  color: var(--color-ink-soft);
  margin: 0;
}

@media (max-width: 1024px) {
  .plan-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

/* 手机端两列套餐：4 张卡两两并排，减少纵向滚动浪费 */
@media (max-width: 768px) {
  .plan-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
  }
}

@media (max-width: 640px) {
  .pricing-page { padding: var(--space-6) var(--space-4); }
  .pricing-header h1 { font-size: 26px; }
  .plan-card { padding: var(--space-3) 10px; }
  .plan-badge {
    top: -10px;
    right: var(--space-2);
    font-size: 11px;
    padding: 2px var(--space-2);
  }
  .plan-card h2 { font-size: 16px; margin-bottom: var(--space-2); }
  .plan-price { margin-bottom: var(--space-1); }
  .plan-price .currency { font-size: 14px; }
  .plan-price .amount { font-size: 26px; }
  .plan-desc { font-size: 12px; line-height: 1.5; margin-bottom: var(--space-3); }
  .plan-features { margin-bottom: var(--space-3); }
  .plan-features li {
    align-items: flex-start;
    gap: 4px;
    font-size: 12px;
    line-height: 1.45;
  }
  .plan-features .el-icon { flex-shrink: 0; margin-top: 2px; font-size: 12px; }
  .plan-buy { height: 40px; font-size: 13px; }
  .style-tab { min-height: 44px; border-radius: 2px; }
  .stage-arrow { width: 44px; height: 44px; }
}
</style>
