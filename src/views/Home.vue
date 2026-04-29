<template>
  <div>
    <!-- Hero 区域 - 移出 home-page 容器，避免被 max-width 约束 -->
    <section class="hero-section">
      <div class="hero-content">
        <h1 class="hero-title">
          <span class="title-line">传承家族记忆</span>
          <span class="title-line accent">延续文化根脉</span>
        </h1>
        <p class="hero-desc">
          以宁静禅意之心，追溯家族渊源，记录世代传承，让每一份记忆都有归处
        </p>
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
          <p>
            我族源自华夏大地，历经数百年风雨沧桑，枝繁叶茂，子孙绵延。从先祖筚路蓝缕、开基立业，到如今家族兴旺、人才辈出，每一代人都以自己的方式续写着家族的辉煌篇章。
          </p>
          <p>
            家族历来重视教育传承，崇尚"耕读传家"之训。历代先贤或以学问立身，或以德行传世，留下了宝贵的精神财富。族谱记载的不仅是血脉的延续，更是文化的传承与精神的接力。
          </p>
          <p>
            如今，我们重修族谱、整理家史，旨在让后人知晓来处，铭记根本。无论身在何方，血脉相连的亲情与文化认同，始终是家族成员心中最温暖的归属。
          </p>
          <p class="origin-link">了解更多 →</p>
        </div>
        <div class="origin-image">
          <img
            src="/images/jiazuyuanyan.webp"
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
            <img :src="item.url" :alt="item.caption" />
            <div class="gallery-overlay">
              <span class="gallery-caption">{{ item.caption }}</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    </div>
  </div>
</template>

<script setup>
import { inject, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  FolderOpened,
  Plus,
  Collection,
  Grid,
  Reading,
  Share,
  User,
  ArrowRight,
  Printer,
  Search,
  Picture
} from '@element-plus/icons-vue'
import { GenealogyDB } from '../utils/db'

const router = useRouter()
const { state, actions } = inject('store')
const dbLoaded = computed(() => state.dbLoaded)

const galleryItems = [
  {
    url: 'https://images.unsplash.com/photo-1516961642265-531546e84af2?w=400&h=300&fit=crop',
    caption: '祖宅老院 · 1950s'
  },
  {
    url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=300&fit=crop',
    caption: '家族合影 · 1962'
  },
  {
    url: 'https://images.unsplash.com/photo-1505664194779-8beaceb93744?w=400&h=300&fit=crop',
    caption: '族谱古籍 · 清代'
  },
  {
    url: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=400&h=300&fit=crop',
    caption: '故里山水 · 家乡风貌'
  },
  {
    url: 'https://images.unsplash.com/photo-1518998053901-5348d3961a04?w=400&h=300&fit=crop',
    caption: '宗祠建筑 · 传承之地'
  }
]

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

const handleOpenDb = async () => {
  const success = await GenealogyDB.openFile()
  if (success) {
    actions.setDbLoaded(true)
    ElMessage.success('数据库加载成功')
    router.push('/management')
  }
}

const scrollToOrigin = () => {
  document.getElementById('origin-section')?.scrollIntoView({ behavior: 'smooth' })
}

const handleCreateDb = async () => {
  await GenealogyDB.init()
  const success = await GenealogyDB.saveAsFile()
  if (success) {
    actions.setDbLoaded(true)
    ElMessage.success('新族谱创建成功')
    router.push('/management')
  }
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
  padding: 10px var(--space-6) 60px;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  
  /* 确保占满整个视口宽度 */
  width: 100vw;
  margin-left: calc(-50vw + 50%);
  
  /* 背景图片设置 - 支持主流格式：jpg, jpeg, png, webp, gif（包括动态gif） */
  background-image: url('/images/zupuBJ-1.gif');
  background-repeat: no-repeat;
  background-position: center center;
  /* 确保背景图片占满整个屏幕宽度和高度 */
  background-size: cover;
  
  /* 背景模糊控制 - 可以调整 0px 到 20px */
  backdrop-filter: blur(0px);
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
  color: #2d3a2d;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}

.title-line {
  display: block;
}

.title-line.accent {
  color: #508674;
}

.hero-desc {
  font-size: 20px;
  color: #6b7a6b;
  line-height: 1.8;
  margin-bottom: var(--space-6);
  max-width: none;
  margin-left: auto;
  margin-right: auto;
  margin-top:  var(--space-6);
  white-space: nowrap;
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
  color: #2d3a2d;
  margin-bottom: var(--space-4);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}

.origin-text p {
  font-size: var(--text-base);
  color: #5a6a5a;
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
  color: #4a5a4a;
  font-style: italic;
  line-height: 1.6;
  margin-bottom: var(--space-2);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}

.origin-quote span {
  font-size: var(--text-sm);
  color: #7a8a7a;
}

/* ===== 通用标题 ===== */
.section-header {
  text-align: center;
  margin-bottom: var(--space-6);
}

.section-title {
  font-size: 36px;
  font-weight: 600;
  color: #2d3a2d;
  margin-bottom: var(--space-2);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}

.section-subtitle {
  font-size: var(--text-base);
  color: #7a8a7a;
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
  color: #2d3a2d;
  margin-bottom: var(--space-2);
}

.feature-desc {
  font-size: var(--text-sm);
  color: #7a8a7a;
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
