<template>
  <div>
    <!-- Hero 区域 - 移出 home-page 容器，避免被 max-width 约束 -->
    <section class="hero-section" :style="{ backgroundImage: `url(${siteConfig.assets.bg})` }">
      <div class="hero-content">
        <h1 class="hero-title">
          <span class="title-line">传承家族记忆</span>
          <span class="title-line accent">延续文化根脉</span>
        </h1>
        <p class="hero-desc">{{ siteConfig.copy.slogan }}</p>
        <div class="hero-actions">
          <el-button
            type="primary"
            size="large"
            class="hero-btn"
            @click="scrollToOrigin"
          >
            探索族谱
            <el-icon><ArrowRight /></el-icon>
          </el-button>
        </div>
      </div>
    </section>

    <div class="home-page">
    <!-- 家族渊源 -->
    <section class="origin-section" id="origin-section">
      <div class="section-header">
        <h2 class="section-title">家族渊源</h2>
      </div>
      <div class="origin-content">
        <div class="origin-text">
          <h3>源远流长，世代相传</h3>
          <p v-for="(para, i) in originParagraphs" :key="i">{{ para }}</p>
          <p class="origin-link">了解更多 →</p>
        </div>
        <div class="origin-image">
          <img
            :src="siteConfig.yuanyuan.bg"
            alt="家族渊源"
          />
        </div>
      </div>
      <div class="origin-quote">
        <p>"参天之木，必有其根；怀山之水，必有其源;人之有祖，亦犹是焉。"</p>
        <span>—— 张澍《姓氏寻源》</span>
      </div>
    </section>

    <!-- 核心功能 -->
    <section class="features-section">
      <div class="section-header">
        <h2 class="section-title">核心功能</h2>
        <p class="section-subtitle">
          探索家族文化的多维呈现，让传承触手可及
        </p>
      </div>
      <div class="features-grid">
        <div
          v-for="(feature, index) in features"
          :key="index"
          class="feature-card"
        >
          <div class="feature-icon">
            <el-icon><component :is="feature.icon" /></el-icon>
          </div>
          <h3 class="feature-title">{{ feature.title }}</h3>
          <p class="feature-desc">{{ feature.desc }}</p>
        </div>
      </div>
    </section>

    <!-- 家族影像 -->
    <section class="gallery-section">
      <div class="section-header">
        <h2 class="section-title">家族影像</h2>
        <p class="section-subtitle">光影定格岁月，影像珍藏记忆</p>
      </div>
      <div class="gallery-grid">
        <div
          v-for="(item, index) in galleryItems"
          :key="index"
          class="gallery-item"
        >
          <div class="gallery-image">
            <img :src="item.url" :alt="item.title" />
            <div class="gallery-overlay">
              <span class="gallery-caption">{{ item.title }}</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { Grid, Reading, User, Search, ArrowRight } from '@element-plus/icons-vue'
import { siteConfig } from '../utils/siteConfig'

/* 渊源文案：按行拆段（空行跳过） */
const originParagraphs = computed(() =>
  String(siteConfig.yuanyuan.text || '')
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(Boolean)
)

/* 家庭影像：设置表格 photos 字段（每行 "标题","链接"） */
const galleryItems = computed(() =>
  (siteConfig.photos || []).filter(p => p && p.url)
)

const features = [
  {
    icon: Grid,
    title: '族谱树状图',
    desc: '可视化呈现家族血脉脉络，清晰展示世代传承与分支繁衍'
  },
  {
    icon: Reading,
    title: '家族故事',
    desc: '记录历代先贤事迹与家族轶事，让精神财富代代相传'
  },
  {
    icon: User,
    title: '成员档案',
    desc: '建立完善的家族成员信息库，记录生平与成就'
  },
  {
    icon: Search,
    title: '寻根问祖',
    desc: '提供寻根溯源工具，帮助族人追溯血脉根源'
  }
]

const scrollToOrigin = () => {
  document.getElementById('origin-section')?.scrollIntoView({ behavior: 'smooth' })
}
</script>

<style scoped>
.home-page {
  max-width: 1200px;
  margin: 0 auto;
}

/* ===== Hero 区域 ===== */
.hero-section {
  text-align: center;
  padding: var(--space-6) var(--space-6) var(--space-8);
  /* 主区已 margin-top:60px 让出固定顶栏，这里按剩余视口高度算，避免首屏多出一截 */
  min-height: calc(100vh - 60px);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  /* 主区已是全宽，无需 100vw + 负 margin 的 hack（窄屏会撑出横向滚动条） */
  width: 100%;
  overflow: hidden;

  /* 背景图片由设置表格 assets.bg 配置（模板内联绑定） */
  background-repeat: no-repeat;
  background-position: center center;
  background-size: cover;
}

.hero-section::before {
  content: '';
  position: absolute;
  inset: 0;
  /* 背景遮罩层 - 控制背景图片透明度 */
  /* rgba 参数：红, 绿, 蓝, 透明度(0.0-1.0) */
  /* 值越小背景越透明，值越大背景图片越不明显 */
  background-color: rgba(255, 255, 255, 0.6);
}

.hero-content {
  position: relative;
  z-index: 1;
}

.hero-title {
  font-size: 60px;
  font-weight: 600;
  line-height: 1.3;
  margin-bottom: var(--space-4);
  color: var(--color-ink);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}

.title-line {
  display: block;
}

.title-line.accent {
  color: #508674;
}

.hero-desc {
  font-size: var(--text-lg);
  color: var(--color-ink-soft);
  line-height: 1.8;
  margin: var(--space-6) auto 0;
  max-width: 720px;
  padding: 0 var(--space-4);
  /* 窄屏允许折行，不再 nowrap 撑破容器 */
  white-space: normal;
}

.hero-actions {
  display: flex;
  justify-content: center;
  gap: var(--space-3);
}

.hero-btn {
  padding: 0 var(--space-6);
  height: 60px;
  font-size: 20px;
  border-radius: 16px;
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  background: #508674;
  border-color: #508674;
  color: white;
  margin-top:  var(--space-6);
}

.hero-btn:hover {
  background: #3d6b5c;
  border-color: #3d6b5c;
  color: white;
}

/* ===== 家族渊源 ===== */
.origin-section {
  padding: 60px var(--space-6);
  margin-bottom: var(--space-6);
}

.origin-content {
  display: flex;
  gap: var(--space-8);
  align-items: center;
  max-width: 1200px;
  margin: 0 auto var(--space-6);
}

.origin-text {
  flex: 1;
}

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

.origin-link {
  color: #508674;
  font-size: var(--text-sm);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.origin-link:hover {
  text-decoration: underline;
}

.origin-image {
  flex: 1;
  max-width: 520px;
}

.origin-image img {
  width: 100%;
  height: auto;
  aspect-ratio: 3/4;
  object-fit: cover;
  border-radius: 16px;
}

.origin-quote {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--space-5);
  background: #f0ebe4;
  border-radius: 16px;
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

.origin-quote span {
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
}

/* ===== 通用标题 ===== */
.section-header {
  text-align: center;
  margin-bottom: var(--space-6);
}

.section-title {
  font-size: 36px;
  font-weight: 600;
  color: var(--color-ink);
  margin-bottom: var(--space-2);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}

.section-subtitle {
  font-size: var(--text-base);
  color: var(--color-ink-muted);
}

/* ===== 核心功能 ===== */
.features-section {
  padding: 60px var(--space-6);
  margin-bottom: var(--space-6);
}

.features-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-4);
  max-width: 1200px;
  margin: 0 auto;
}

.feature-card {
  background: white;
  border-radius: 16px;
  padding: var(--space-5);
  text-align: left;
  border: 1px solid #e8e4de;
  transition: all 0.3s ease;
}

.feature-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
  transform: translateY(-2px);
  border: 1px solid #508674;
}

.feature-icon {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: var(--space-3);
}

.feature-icon .el-icon {
  font-size: 24px;
  color: #508674;
}

.feature-icon .el-icon svg {
  width: 24px;
  height: 24px;
  transition: transform 0.3s ease;
}

.feature-card:hover .feature-icon .el-icon svg {
  transform: scale(1.5);
}

.feature-title {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-ink);
  margin-bottom: var(--space-2);
}

.feature-desc {
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
  line-height: 1.6;
}

/* ===== 家族影像 ===== */
.gallery-section {
  padding: 60px var(--space-6);
  margin-bottom: var(--space-6);
}

.gallery-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: var(--space-3);
  max-width: 1200px;
  margin: 0 auto;
}

.gallery-item {
  position: relative;
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  aspect-ratio: 3/4;
}

.gallery-image {
  position: relative;
  width: 100%;
  height: 100%;
}

.gallery-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.5s ease;
}

.gallery-item:hover .gallery-image img {
  transform: scale(1.05);
}

.gallery-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to top,
    rgba(0, 0, 0, 0.6) 0%,
    transparent 60%
  );
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: var(--space-3);
}

.gallery-caption {
  font-size: var(--text-sm);
  color: white;
  font-weight: 500;
}

/* 响应式 */
@media (max-width: 1024px) {
  .hero-title {
    font-size: 36px;
  }

  .origin-content {
    flex-direction: column;
    gap: var(--space-5);
  }

  .origin-image {
    max-width: 100%;
  }

  .features-grid.gallery-grid {
    grid-template-columns: repeat(3, 1fr);
  }

  .footer-content {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .hero-section {
    padding: 60px var(--space-4) 40px;
  }

  .hero-title {
    font-size: 28px;
  }

  .features-grid {
    grid-template-columns: 1fr;
  }

  .gallery-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .actions-grid {
    grid-template-columns: 1fr;
  }
}
</style>
