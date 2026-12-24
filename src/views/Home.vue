<template>
  <div>
    <!-- Hero 区域：配置由 assets.bg / copy.slogan 驱动；assets.bg 填 .mp4 时仅桌面端播视频，移动端与减少动态效果回退静态图 -->
    <section
      ref="heroRef"
      class="hero-section"
      :class="{ 'has-video': heroShowVideo }"
      :style="{ '--hero-bg': `url(${heroStaticBg})` }"
    >
      <div v-if="heroShowVideo" class="hero-video-wrap" aria-hidden="true">
        <video
          ref="heroVideoRef"
          class="hero-video"
          :src="heroBg"
          :poster="heroStaticBg"
          autoplay
          muted
          loop
          playsinline
          preload="metadata"
          @error="videoFailed = true"
        ></video>
      </div>
      <div class="hero-content">
        <h1 class="hero-title">
          <span class="title-line">传承家族记忆</span>
          <span class="title-line accent">延续文化根脉</span>
        </h1>
        <p class="hero-desc">{{ siteConfig.copy.slogan }}</p>
        <div class="hero-actions">
          <el-button type="primary" size="large" class="hero-btn" @click="scrollToOrigin">
            探索族谱
            <el-icon><ArrowRight /></el-icon>
          </el-button>
        </div>
      </div>
    </section>

    <div class="home-page">
      <!-- 家族渊源 / 姓氏源流：摘要 + 点击「了解更多」展开全文 -->
      <section
        v-if="show('origin')"
        :id="secId('origin')"
        :style="orderStyle('origin')"
        class="origin-section"
      >
        <div class="section-header">
          <h2 class="section-title">{{ h.origin.title }}</h2>
        </div>
        <div class="origin-content">
          <div class="origin-text">
            <h3>{{ h.origin.subtitle }}</h3>
            <p v-for="(para, i) in originBrief" :key="'b' + i">{{ para }}</p>
            <Transition name="fold">
              <div v-if="originExpanded" class="origin-more">
                <p v-for="(para, i) in originMore" :key="'m' + i">{{ para }}</p>
                <p v-if="hasMoreLink" class="origin-more-link">
                  <a :href="moreLinkUrl" target="_blank" rel="noopener noreferrer">{{ moreLinkText }} →</a>
                </p>
              </div>
            </Transition>
            <button v-if="hasMore" type="button" class="origin-link" @click="originExpanded = !originExpanded">
              {{ originExpanded ? '收起 ↑' : h.origin.linkText + ' →' }}
            </button>
          </div>
          <div class="origin-image">
            <div class="origin-frame">
              <img :src="originImage" :alt="h.origin.title" />
            </div>
          </div>
        </div>
        <div v-if="showQuote" class="origin-quote">
          <p>{{ originQuote }}</p>
          <span>{{ originQuoteBy }}</span>
        </div>
      </section>

      <!-- 字辈派语 -->
      <section
        v-if="show('zibei')"
        :id="secId('zibei')"
        :style="orderStyle('zibei')"
        class="list-section"
      >
        <div class="section-header">
          <h2 class="section-title">{{ h.zibei.title }}</h2>
          <p class="section-subtitle">{{ h.zibei.subtitle }}</p>
        </div>
        <div class="prose-card">
          <p v-if="h.zibei.intro" class="prose-intro">{{ h.zibei.intro }}</p>
          <p v-for="(para, i) in zibeiParas" :key="i" class="zibei-line">{{ para }}</p>
          <div v-if="zibeiRows.length" class="row-grid compact">
            <div v-for="(r, i) in zibeiRows" :key="'z' + i" class="row-card">
              <h3>{{ r.title }}</h3>
              <p v-if="r.desc">{{ r.desc }}</p>
            </div>
          </div>
        </div>
      </section>

      <!-- 郡望堂号 / 族训家规 / 先贤风采 / 家族大事记：同一套「标题|说明」行列表 -->
      <section
        v-for="s in rowSections"
        :key="s.id"
        :id="secId(s.id)"
        :style="orderStyle(s.id)"
        class="list-section"
      >
        <div class="section-header">
          <h2 class="section-title">{{ s.title }}</h2>
          <p class="section-subtitle">{{ s.subtitle }}</p>
        </div>
        <p v-if="s.intro" class="list-intro">{{ s.intro }}</p>
        <div class="row-grid">
          <div v-for="(r, i) in s.rows" :key="i" class="row-card">
            <h3>{{ r.title }}</h3>
            <p v-if="r.desc">{{ r.desc }}</p>
          </div>
        </div>
      </section>

      <!-- 核心功能（可配置关闭） -->
      <section
        v-if="show('features') && h.features.enabled !== 'false'"
        :id="secId('features')"
        :style="orderStyle('features')"
        class="features-section"
      >
        <div class="section-header">
          <h2 class="section-title">{{ h.features.title }}</h2>
          <p class="section-subtitle">{{ h.features.subtitle }}</p>
        </div>
        <div class="features-grid">
          <div v-for="(f, i) in featureItems" :key="'f' + i" class="feature-card clickable" @click="go(f.url)">
            <div class="feature-icon">
              <el-icon><component :is="iconOf(f.icon)" /></el-icon>
            </div>
            <h3 class="feature-title">{{ f.title }}</h3>
            <p class="feature-desc">{{ f.desc }}</p>
          </div>
        </div>
      </section>

      <!-- 家族影像 -->
      <section
        v-if="show('gallery')"
        :id="secId('gallery')"
        :style="orderStyle('gallery')"
        class="gallery-section"
      >
        <div class="section-header">
          <h2 class="section-title">{{ h.gallery.title }}</h2>
          <p class="section-subtitle">{{ h.gallery.subtitle }}</p>
        </div>
        <div class="gallery-grid">
          <div v-for="(item, index) in galleryItems" :key="index" class="gallery-item">
            <div class="gallery-image">
              <img :src="item.url" :alt="item.title" />
            </div>
            <div class="gallery-overlay">
              <span class="gallery-caption">{{ item.title }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 快捷入口 -->
      <section
        v-if="show('actions') && actionItems.length"
        :id="secId('actions')"
        :style="orderStyle('actions')"
        class="actions-section"
      >
        <div class="section-header">
          <h2 class="section-title">{{ h.actions.title }}</h2>
          <p class="section-subtitle">{{ h.actions.subtitle }}</p>
        </div>
        <div class="action-grid">
          <button v-for="(a, i) in actionItems" :key="'a' + i" type="button" class="action-card" @click="go(a.url)">
            <span class="action-icon"><el-icon><component :is="iconOf(a.icon)" /></el-icon></span>
            <span class="action-text">
              <b>{{ a.title }}</b>
              <small v-if="a.desc">{{ a.desc }}</small>
            </span>
            <el-icon class="action-arrow"><ArrowRight /></el-icon>
          </button>
        </div>
      </section>

      <!-- 数据速览：仅当表格填写了 home.stats.items 才出现 -->
      <section
        v-if="show('stats') && h.stats.enabled !== 'false' && statItems.length"
        :id="secId('stats')"
        :style="orderStyle('stats')"
        class="stats-section"
      >
        <div class="section-header">
          <h2 class="section-title">{{ h.stats.title }}</h2>
          <p class="section-subtitle">{{ h.stats.subtitle }}</p>
        </div>
        <div class="stat-grid">
          <div v-for="(s, i) in statItems" :key="'s' + i" class="stat-card">
            <strong>{{ s.desc }}</strong>
            <span>{{ s.title }}</span>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  Grid, Reading, User, Search, ArrowRight, Collection, School,
  Location, Star, Flag, Document, Calendar, Picture, DataAnalysis
} from '@element-plus/icons-vue'
import { siteConfig, parseRows } from '../utils/siteConfig'

const router = useRouter()
const h = computed(() => siteConfig.home)

/* Hero 背景：assets.bg 支持图片与视频。
 * 表格填 .mp4/.webm 时仅在宽屏桌面且未开启「减少动态效果」时播放；
 * 移动端或视频加载失败自动回退默认静态图 herobg.webp，无需新增配置键。 */
const heroRef = ref(null)
const heroVideoRef = ref(null)
const videoFailed = ref(false)
const desktopWide = ref(false)
const reduceMotion = ref(false)
const heroBg = computed(() => siteConfig.assets.bg || '/images/herobg.webp')
const heroIsVideo = computed(() => /\.(mp4|webm|ogg)(\?.*)?$/i.test(heroBg.value))
const heroStaticBg = computed(() => heroIsVideo.value ? '/images/herobg.webp' : heroBg.value)
const heroShowVideo = computed(() => heroIsVideo.value && desktopWide.value && !reduceMotion.value && !videoFailed.value)

let wideQuery = null
let motionQuery = null
let heroObserver = null
let onWideChange = null
let onMotionChange = null

function playHeroVideo() {
  const v = heroVideoRef.value
  if (v && heroShowVideo.value) v.play().catch(() => {})
}

watch(heroBg, () => { videoFailed.value = false })
watch(heroShowVideo, (show) => {
  if (show) playHeroVideo()
  else heroVideoRef.value?.pause()
})

onMounted(() => {
  wideQuery = window.matchMedia('(min-width: 1025px)')
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  desktopWide.value = wideQuery.matches
  reduceMotion.value = motionQuery.matches
  onWideChange = (e) => { desktopWide.value = e.matches }
  onMotionChange = (e) => { reduceMotion.value = e.matches }
  wideQuery.addEventListener('change', onWideChange)
  motionQuery.addEventListener('change', onMotionChange)

  if ('IntersectionObserver' in window && heroRef.value) {
    heroObserver = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) playHeroVideo()
      else heroVideoRef.value?.pause()
    }, { threshold: 0.05 })
    heroObserver.observe(heroRef.value)
  }
})

onUnmounted(() => {
  if (wideQuery && onWideChange) wideQuery.removeEventListener('change', onWideChange)
  if (motionQuery && onMotionChange) motionQuery.removeEventListener('change', onMotionChange)
  heroObserver?.disconnect()
})

/* 区块顺序与显隐：由设置表格 home.sections 决定；公版走默认值 */
const sectionIds = ['origin', 'zibei', 'hall', 'values', 'notables', 'timeline', 'features', 'gallery', 'actions', 'stats']
const sections = computed(() => {
  const raw = String(h.value.sections || '').split(',').map(s => s.trim()).filter(Boolean)
  return raw.length ? raw.filter(id => sectionIds.includes(id)) : sectionIds
})
const show = id => sections.value.includes(id)
const orderStyle = id => ({ order: sections.value.indexOf(id) })
const secId = id => (id === 'origin' ? 'origin-section' : 'sec-' + id)

/* 通用工具 */
const paras = value => String(value || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean)
const first = (...vals) => vals.find(v => String(v || '').trim()) || ''
const ICONS = { grid: Grid, reading: Reading, user: User, search: Search, collection: Collection,
  school: School, location: Location, star: Star, flag: Flag, document: Document,
  calendar: Calendar, picture: Picture, data: DataAnalysis }
const iconOf = name => ICONS[String(name || '').toLowerCase()] || Grid
const go = url => {
  const u = String(url || '').trim()
  if (!u) return
  if (u.startsWith('#')) {
    document.getElementById(u.slice(1))?.scrollIntoView({ behavior: 'smooth' })
  } else {
    router.push(u)
  }
}

/* 渊源：摘要 + 展开全文（home.origin.* 优先，留空回退 yuanyuan.*） */
const originExpanded = ref(false)
const originBrief = computed(() => paras(first(h.value.origin.text, siteConfig.yuanyuan.text)))
const originMore = computed(() => paras(first(h.value.origin.more, siteConfig.yuanyuan.more)))
const hasMore = computed(() => originMore.value.length > 0)
/* 展开区末尾的延伸阅读链接：文字与地址都由表格配置，任一为空则不显示 */
const moreLinkUrl = computed(() => String(h.value.origin.moreLinkUrl || '').trim())
const moreLinkText = computed(() => String(h.value.origin.moreLinkText || '').trim() || '阅读更多')
const hasMoreLink = computed(() => !!moreLinkUrl.value)
const originImage = computed(() => first(h.value.origin.image, siteConfig.yuanyuan.bg))
const DEFAULT_QUOTE = '"参天之木，必有其根；怀山之水，必有其源；人之有祖，亦犹是焉。"'
const originQuote = computed(() => { const q = h.value.origin.quote || DEFAULT_QUOTE; return q === '-' ? '' : q })
const originQuoteBy = computed(() => h.value.origin.quoteBy || '—— 张澍《姓氏寻源》')
const showQuote = computed(() => !!originQuote.value)

/* 字辈 */
const zibeiParas = computed(() => paras(h.value.zibei.text))
const zibeiRows = computed(() => parseRows(h.value.zibei.items))

/* 行列表区块 */
const rowSections = computed(() => ['hall', 'values', 'notables', 'timeline']
  .filter(show)
  .map(id => ({ id, ...h.value[id], rows: parseRows(h.value[id].items) })))

/* 核心功能：四个真实产品能力（点击进对应页面）；表格 home.features.items 可覆盖 */
const DEFAULT_FEATURES = [
  { title: '族谱树状图', desc: '从始祖到各房分支层层展开，拖拽即可调整长幼次序，几百人的脉络也一目了然', url: '/management', icon: 'user' },
  { title: '吊线图', desc: '传统垂珠世系，长卷挂轴与册页两种体例，点击名讳即看行传与生卒葬', url: '/chart', icon: 'collection' },
  { title: '沉眠地图', desc: '把分散各地的先人葬地标注成电子地图，扫墓寻踪不再只靠口耳相传', url: '/map', icon: 'location' },
  { title: '排版打印', desc: '内置牒记、欧式、吊线、苏式等传统体例，一键排版导出可直接付印的谱书', url: '/print', icon: 'document' }
]
const featureItems = computed(() => {
  const rows = parseRows(h.value.features.items)
  return rows.length ? rows : DEFAULT_FEATURES
})

/* 快捷入口：仅当表格填写 home.actions.items 才出现（默认区块已不列出，避免与核心功能重复） */
const actionItems = computed(() => parseRows(h.value.actions.items))

/* 数据速览：行格式「指标|数值」 */
const statItems = computed(() => parseRows(h.value.stats.items))

/* 家族影像 */
const galleryItems = computed(() => (siteConfig.photos || []).filter(p => p && p.url))

const scrollToOrigin = () => {
  const firstId = sections.value[0] || 'origin'
  document.getElementById(secId(firstId))?.scrollIntoView({ behavior: 'smooth' })
}
</script>

<style scoped>
.home-page {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
}

/* ===== Hero 区域 ===== */
.hero-section {
  text-align: center;
  padding: var(--space-6) var(--space-6) var(--space-8);
  min-height: calc(100vh - 60px);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  width: 100%;
  overflow: hidden;
  background: transparent;
}
/* Hero 背景（含白纱）在底部一段由不透明淡出至全透明，直接透出全局背景，与底色无关 */
.hero-section::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image: linear-gradient(rgba(255, 255, 255, .6), rgba(255, 255, 255, .6)), var(--hero-bg);
  background-repeat: no-repeat;
  background-position: center center;
  background-size: cover;
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 68%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000 0%, #000 68%, transparent 100%);
}
/* 视频模式：与静态背景共用白纱 + 底部渐隐，避免两套背景叠加 */
.hero-section.has-video::before { display: none; }
.hero-video-wrap {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 68%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000 0%, #000 68%, transparent 100%);
}
.hero-video-wrap::after {
  content: '';
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, .6);
}
.hero-video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.hero-content { position: relative; z-index: 1; }
.hero-title {
  font-size: 60px;
  font-weight: 600;
  line-height: 1.3;
  margin-bottom: var(--space-4);
  color: var(--color-ink);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}
.title-line { display: block; }
.title-line.accent { color: var(--color-primary); }
.hero-desc {
  font-size: var(--text-lg);
  color: var(--color-ink-soft);
  line-height: 1.8;
  margin: var(--space-6) auto 0;
  max-width: 720px;
  padding: 0 var(--space-4);
  white-space: normal;
}
.hero-actions { display: flex; justify-content: center; gap: var(--space-3); }
.hero-btn {
  padding: 0 var(--space-6);
  height: 60px;
  font-size: 20px;
  border-radius: 16px;
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: white;
  margin-top: var(--space-6);
}
.hero-btn:hover { background: var(--el-color-primary-dark-2); border-color: var(--el-color-primary-dark-2); color: white; }

/* ===== 通用标题 ===== */
.section-header { text-align: center; margin-bottom: var(--space-6); }
.section-title {
  font-size: 36px;
  font-weight: 600;
  color: var(--color-ink);
  margin-bottom: var(--space-2);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}
/* 朱砂点睛：版块大标题下居中一枚短朱签 */
.section-title::after {
  content: "";
  display: block;
  width: 28px;
  height: 2px;
  margin: 12px auto 0;
  background: var(--color-cinnabar);
}
.section-subtitle { font-size: var(--text-base); color: var(--color-ink-muted); }

/* ===== 渊源 ===== */
.origin-section { padding: 60px var(--space-6); margin-bottom: var(--space-6); }
.origin-content {
  display: flex;
  gap: var(--space-8);
  align-items: center;
  max-width: 1200px;
  margin: 0 auto var(--space-6);
}
.origin-text { flex: 1; }
.origin-text h3 {
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--color-ink);
  margin-bottom: var(--space-4);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}
.origin-text p {
  font-size: var(--text-base);
  color: var(--color-ink-soft);
  line-height: 1.8;
  margin-bottom: var(--space-4);
}
.origin-more p { color: var(--color-ink-muted); }
.origin-more-link { margin-top: var(--space-2); }
.origin-more-link a {
  color: var(--color-primary);
  font-size: var(--text-sm);
  text-decoration: none;
  border-bottom: 1px solid currentColor;
}
.origin-more-link a:hover { color: var(--color-primary); }
.fold-enter-active, .fold-leave-active { transition: opacity .25s ease, transform .25s ease; }
.fold-enter-from, .fold-leave-to { opacity: 0; transform: translateY(-6px); }
.origin-link {
  border: 0;
  background: none;
  padding: 0;
  color: var(--color-primary);
  font-size: var(--text-sm);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.origin-link:hover { text-decoration: underline; }
/* 装裱主图：与光影记忆同源的宣纸卡纸 + 内框细线 + 柔影，卡纸略宽以匹配主图尺寸 */
.origin-image { flex: 1; max-width: 544px; }
.origin-frame {
  padding: 12px 12px 14px;
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
  border-radius: 2px;
  box-shadow: 0 2px 4px rgba(74, 58, 38, .06), 0 14px 30px -14px rgba(74, 58, 38, .22);
}
.origin-image img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 3/4;
  object-fit: cover;
  box-shadow: 0 0 0 1px rgba(196, 148, 100, .38);
}
.origin-quote {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--space-5);
  text-align: center;
}
.origin-quote p {
  font-size: var(--text-lg);
  color: var(--color-ink-faint);
  font-style: italic;
  line-height: 1.6;
  margin-bottom: var(--space-2);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}
.origin-quote span { font-size: var(--text-sm); color: var(--color-ink-muted); }

/* ===== 通用内容区块 ===== */
.list-section, .features-section, .gallery-section, .actions-section, .stats-section {
  padding: 60px var(--space-6);
  margin-bottom: var(--space-6);
}
.list-intro {
  max-width: 860px;
  margin: 0 auto var(--space-5);
  text-align: center;
  color: var(--color-ink-muted);
  line-height: 1.8;
}
/* ===== 古籍书页卡片：无描边、暖宣纸色 + 纤维纹 + 柔影浮起，极淡界行与角饰 ===== */
.prose-card, .row-card, .feature-card, .action-card, .stat-card, .origin-quote {
  position: relative;
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber),
    repeating-linear-gradient(90deg, transparent 0 28px, rgba(160, 138, 108, .028) 28px 29px);
  background-blend-mode: multiply, normal;
  border: none;
  border-radius: 2px;
  overflow: hidden;
  box-shadow: 0 2px 4px rgba(74, 58, 38, .06), 0 14px 30px -14px rgba(74, 58, 38, .22);
  transition: box-shadow .3s ease, transform .3s ease;
}
/* 顶端赭石界行 */
.prose-card::before, .row-card::before, .feature-card::before,
.action-card::before, .stat-card::before, .origin-quote::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(90deg, rgba(196, 148, 100, .42), rgba(196, 148, 100, .12) 45%, transparent 80%);
  pointer-events: none;
}
/* 对角细角饰（左上 + 右下） */
.prose-card::after, .row-card::after, .feature-card::after,
.action-card::after, .stat-card::after, .origin-quote::after {
  content: "";
  position: absolute;
  inset: 10px;
  pointer-events: none;
  background:
    linear-gradient(rgba(196, 148, 100, .35), rgba(196, 148, 100, .35)) top left / 14px 1px no-repeat,
    linear-gradient(rgba(196, 148, 100, .35), rgba(196, 148, 100, .35)) top left / 1px 14px no-repeat,
    linear-gradient(rgba(196, 148, 100, .22), rgba(196, 148, 100, .22)) bottom right / 14px 1px no-repeat,
    linear-gradient(rgba(196, 148, 100, .22), rgba(196, 148, 100, .22)) bottom right / 1px 14px no-repeat;
}
/* 悬停如轻掀一页：只抬阴影与微位移，不出现边框线 */
.row-card:hover, .feature-card:hover, .action-card:hover {
  box-shadow: 0 4px 8px rgba(74, 58, 38, .08), 0 20px 36px -14px rgba(74, 58, 38, .28);
  transform: translateY(-2px);
}

.prose-card {
  max-width: 1200px; /* 与首页各内容区同宽 */
  margin: 0 auto;
  padding: var(--space-6);
}
.prose-intro {
  text-align: center;
  color: var(--color-ink-muted);
  line-height: 1.8;
  margin-bottom: var(--space-5);
}
.zibei-line {
  font-size: 20px;
  letter-spacing: .28em;
  line-height: 2;
  text-align: center;
  color: var(--color-ink);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}
.row-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--space-4);
  max-width: 1200px;
  margin: 0 auto;
}
.row-grid.compact { margin-top: var(--space-5); }
.row-card {
  padding: var(--space-5);
}
.row-card h3 {
  font-size: var(--text-base);
  color: var(--color-ink);
  font-weight: 600;
  margin-bottom: var(--space-2);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}
.row-card p { font-size: var(--text-sm); color: var(--color-ink-muted); line-height: 1.7; white-space: pre-line; }

/* ===== 核心功能 ===== */
.features-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-4);
  max-width: 1200px;
  margin: 0 auto;
}
.feature-card {
  padding: var(--space-5);
  text-align: left;
}
.feature-card.clickable { cursor: pointer; }
.feature-icon {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: var(--space-3);
}
.feature-icon .el-icon { font-size: 24px; color: var(--color-primary); }
.feature-icon .el-icon svg { width: 24px; height: 24px; transition: transform .3s ease; }
.feature-card:hover .feature-icon .el-icon svg { transform: scale(1.5); }
.feature-title { font-size: var(--text-base); font-weight: 600; color: var(--color-ink); margin-bottom: var(--space-2); }
.feature-desc { font-size: var(--text-sm); color: var(--color-ink-muted); line-height: 1.6; white-space: pre-line; }

/* ===== 家族影像 ===== */
.gallery-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: var(--space-3);
  max-width: 1200px;
  margin: 0 auto;
}
/* 装裱相框：宣纸卡纸边 + 内框细线 + 与书页一致的柔影 */
.gallery-item {
  position: relative;
  border-radius: 2px;
  overflow: hidden;
  cursor: pointer;
  padding: 8px 8px 10px;
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
  box-shadow: 0 2px 4px rgba(74, 58, 38, .06), 0 14px 30px -14px rgba(74, 58, 38, .22);
  transition: box-shadow .3s ease, transform .3s ease;
}
.gallery-item:hover {
  box-shadow: 0 4px 8px rgba(74, 58, 38, .08), 0 20px 36px -14px rgba(74, 58, 38, .28);
  transform: translateY(-2px);
}
.gallery-image {
  position: relative;
  width: 100%;
  aspect-ratio: 3/4;
  overflow: hidden;
  box-shadow: 0 0 0 1px rgba(196, 148, 100, .38);
}
.gallery-image img { width: 100%; height: 100%; object-fit: cover; transition: transform .5s ease; }
.gallery-item:hover .gallery-image img { transform: scale(1.05); }
/* 题签：置于装裱卡纸下方，墨色宋体，不再压在照片上 */
.gallery-overlay {
  padding: 9px 4px 2px;
  text-align: center;
}
.gallery-caption {
  font-size: var(--text-sm);
  color: var(--color-ink-soft);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  letter-spacing: .04em;
}

/* ===== 快捷入口 ===== */
.action-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: var(--space-3);
  max-width: 1200px;
  margin: 0 auto;
}
.action-card {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  text-align: left;
  padding: var(--space-4);
  cursor: pointer;
}
.action-icon {
  flex: 0 0 42px;
  height: 42px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(196, 148, 100, .14);
  color: var(--color-primary);
}
.action-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.action-text b { color: var(--color-ink); font-size: var(--text-base); }
.action-text small { color: var(--color-ink-muted); font-size: var(--text-sm); white-space: pre-line; }
.action-arrow { margin-left: auto; color: var(--color-primary); }

/* ===== 数据速览 ===== */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--space-4);
  max-width: 1200px;
  margin: 0 auto;
}
.stat-card {
  text-align: center;
  padding: var(--space-5);
}
.stat-card strong { display: block; font-size: 32px; color: var(--color-primary); font-weight: 600; }
.stat-card span { color: var(--color-ink-muted); font-size: var(--text-sm); }

/* 响应式 */
@media (max-width: 1024px) {
  .hero-title { font-size: 36px; }
  .origin-content { flex-direction: column; gap: var(--space-5); }
  .origin-image { max-width: 100%; }
  .features-grid { grid-template-columns: repeat(2, 1fr); }
  .gallery-grid { grid-template-columns: repeat(3, 1fr); }
}
@media (max-width: 640px) {
  .hero-section {
    min-height: auto; /* 移动端不再强撑整屏，首屏信息更快露出 */
    padding: 48px var(--space-4) 40px;
  }
  .hero-title { font-size: 28px; }
  .hero-desc { font-size: 15px; margin-top: var(--space-4); line-height: 1.7; }
  .hero-actions { flex-wrap: wrap; }
  .hero-btn { height: 48px; padding: 0 var(--space-5); font-size: 16px; border-radius: 4px; }
  .features-grid, .gallery-grid { grid-template-columns: repeat(2, 1fr); }
  .origin-section, .list-section, .features-section, .gallery-section, .actions-section, .stats-section {
    padding: 40px var(--space-4);
  }
  .section-title { font-size: 28px; }
  .zibei-line { font-size: 15px; letter-spacing: .14em; }
  .gallery-caption { font-size: 12px; }
  .feature-card, .row-card, .action-card, .stat-card { padding: var(--space-4); }
}
</style>
