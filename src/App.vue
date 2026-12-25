<template>
  <el-container class="app-container">
    <el-header class="app-header">
      <div class="header-content">
        <h1 class="logo">
          <img class="logo-favicon" :src="siteFavicon" alt="" />
          <span>{{ siteConfig.copy.siteName }}</span>
        </h1>
        <el-menu
          ref="menuRef"
          mode="horizontal"
          menu-trigger="click"
          :router="true"
          :default-active="activeMenu"
          class="header-menu"
          @select="closeHeaderMenuPopup"
        >
          <el-menu-item index="/">首页</el-menu-item>
          <el-menu-item index="/management">族谱管理</el-menu-item>
          <el-menu-item index="/chart">吊线图</el-menu-item>
          <el-menu-item index="/map">沉眠地图</el-menu-item>
          <el-menu-item index="/statistics">数据统计</el-menu-item>
          <el-menu-item index="/print">排版打印</el-menu-item>
          <el-menu-item index="/pricing">打印服务</el-menu-item>
        </el-menu>
        <button v-if="!authState.token" class="auth-login-btn" type="button" @click="openLogin">登录</button>
        <el-dropdown v-if="authState.token" class="header-auth" trigger="click" @command="handleAuthCommand">
          <button class="auth-user" type="button">
            <img v-if="authState.avatar" :src="authState.avatar" class="auth-avatar-img" alt="头像" />
            <span v-else class="auth-avatar" aria-hidden="true">{{ avatarChar }}</span>
            <span class="auth-name">{{ authState.nickname || authState.username }}</span>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="account">用户中心</el-dropdown-item>
              <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </el-header>
    
    <el-main class="app-main" :class="{ 'no-footer': !showFooter }">
      <!-- 数据源横幅：仅在线库加载失败时提示（不阻塞本地功能）；正常只读展示不打扰访客 -->
      <div v-if="state.onlineError" class="source-banner source-banner-error">
        在线库加载失败：{{ state.onlineError }} · 可新建本地族谱或打开本地文件
      </div>
      <router-view />

      <!-- 全局登录/注册灯箱 -->
      <LoginDialog />
    </el-main>
    
    <el-footer class="app-footer" v-if="showFooter">
      <div class="footer-fret footer-fret-top" aria-hidden="true"></div>
      <div class="footer-hero">
        <span v-if="footerSeals[0]" class="footer-seal">{{ footerSeals[0] }}</span>
        <div class="footer-plaque">{{ hallName }}</div>
        <span v-if="footerSeals[1]" class="footer-seal">{{ footerSeals[1] }}</span>
      </div>
      <p v-if="footerMotto" class="footer-motto">{{ footerMotto }}</p>
      <div class="footer-content">
        <div class="footer-column">
          <h4>快速链接</h4>
          <router-link to="/">首页</router-link>
          <router-link to="/chart">吊线图</router-link>
          <router-link to="/management">族谱管理</router-link>          
          <router-link to="/map">沉眠地图</router-link>          
          <router-link to="/statistics">数据统计</router-link>
          <router-link to="/print">排版打印</router-link>
        </div>
        <div class="footer-column">
          <h4>联系方式</h4>
          <p v-if="siteConfig.copy.contactEmail">{{ siteConfig.copy.contactEmail }}</p>
          <a v-if="siteConfig.copy.blogUrl" :href="siteConfig.copy.blogUrl" target="_blank">
            {{ siteConfig.copy.blogLabel || '博客' }}
          </a>
        </div>
        <div class="footer-column">
          <h4>关于我们</h4>
          <p v-for="(line, i) in aboutLines" :key="i">{{ line }}</p>
        </div>
      </div>
      <div class="footer-fret footer-fret-bottom" aria-hidden="true"></div>
      <div class="footer-bottom">
        <p>© 2026 {{ siteConfig.copy.siteName }} · 版权所有</p>
      </div>
    </el-footer>
  </el-container>
</template>

<script setup>
import { computed, provide, ref, onMounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useStore } from './utils/store'
import { siteConfig, loadSiteConfig, applySeo, isPrivate, siteFavicon } from './utils/siteConfig'
import { authState, logout, refreshMe, hasViewPerm } from './utils/auth'
import { ensureOnlineDbData } from './utils/onlineDb'
import LoginDialog from './components/LoginDialog.vue'

const route = useRoute()
const router = useRouter()
const menuRef = ref(null)
const activeMenu = computed(() => route.path)

/* 触屏下折叠菜单「...」选中某项跳转后，浮层有时会保持展开；主动收起 */
function closeHeaderMenuPopup() {
  menuRef.value?.close('sub-menu-more')
}
watch(() => route.fullPath, () => {
  closeHeaderMenuPopup()
  nextTick(closeHeaderMenuPopup)
})
/* 页脚共用范围：首页与打印服务页；no-footer 判断与页脚显隐同步 */
const showFooter = computed(() => route.path === '/' || route.path === '/pricing')
/* 页脚「关于我们」按行拆分，内容由设置表格 copy.about 覆盖 */
const aboutLines = computed(() => String(siteConfig.copy.about || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean))
/* 页脚朱印：+ / , / ，分隔，取前两方；堂号、家训均可表格覆盖，填 - 隐藏 */
const isHidden = v => String(v || '').trim() === '-'
const footerSeals = computed(() => String(siteConfig.copy.footerSeals || '族谱+传承').split(/[+,，]/).map(s => s.trim()).filter(Boolean).slice(0, 2))
const footerMotto = computed(() => isHidden(siteConfig.copy.footerMotto) ? '' : (siteConfig.copy.footerMotto || '木本水源 · 世代相承'))
const hallName = computed(() => isHidden(siteConfig.copy.footerHall) ? '' : (siteConfig.copy.footerHall || '天下族谱'))
/* 顶栏头像：有真实头像显示图片，否则取用户名首字 */
const avatarChar = computed(() => (authState.username || '客').charAt(0))

/* 会话恢复：有 token 时同步一次最新权限（权限以服务端为准） */
onMounted(() => { if (authState.token) refreshMe().catch(() => {}) })

/* 私版在线库加载：仅登录且具查看权时拉取；未登录/无权限的公开访客不发请求、不打扰。
 * 具体加载收敛在 ensureOnlineDbData（路由守卫进入数据页时也会调用，带 token）。
 * 这里在首屏提前拉取一次，让有权限用户打开首页时数据速览即为最新。 */
async function tryLoadOnlineDb() {
  if (!isPrivate()) return
  if (!authState.token) return
  try { await refreshMe() } catch { /* 网络异常不再重试，进入数据页时守卫会再试 */ }
  if (!hasViewPerm()) return
  await ensureOnlineDbData()
}

/* 登录灯箱：原地弹出，不跳页 */
const { state, actions } = useStore()
const openLogin = () => actions.openLoginDialog()

async function handleAuthCommand(cmd) {
  if (cmd === 'account') {
    router.push('/account')
  } else if (cmd === 'logout') {
    await logout()
    ElMessage.success('已退出登录')
    router.push('/')
  }
}

// 站点配置：环境变量 + 设置表格（CONFIG_URL），逐键兜底
loadSiteConfig().then(async () => {
  applySeo()
  const parts = [route.meta.title || '', siteConfig.copy.siteName, siteConfig.copy.subtitle].filter(Boolean)
  document.title = parts.join(' - ')

  // 私版：会话校验后，有查看权才拉取在线库只读展示
  await tryLoadOnlineDb()
})

// 提供全局状态管理（state/actions 已在上方 openLogin 处解构）
provide('store', { state, actions })
</script>

<style scoped>
.app-container {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-header {
  /* 实底宣纸白，取代半透明毛玻璃：滚动时不再透出下方文字，常驻即有分量 */
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
  padding: 0;
  box-shadow: 0 2px 14px rgba(74, 58, 38, .09);
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 1000;
}

/* 顶栏底边赭石回纹：与页脚同款，铺满视口宽度 */
.app-header::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 6px;
  color: var(--color-secondary);
  background-image: repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 8px, currentColor 8px 10px, transparent 10px 16px);
  background-size: 16px 6px;
  opacity: .5;
  pointer-events: none;
}

.header-content {
  max-width: 1400px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 60px;
  padding: 0 16px;
  width: 100%;
}

.logo {
  color: var(--color-ink);
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}

.logo-favicon {
  width: 1.25em;
  height: 1.25em;
  object-fit: contain;
  flex-shrink: 0;
}

.header-menu {
  background: transparent;
  border: none;
  flex: 1;
  margin-left: 16px;
  display: flex;
  justify-content: flex-end;
  text-align: right;
}

.header-menu .el-menu-item {
  position: relative;
  color: var(--color-ink);
  font-size: 16px;
  min-width: auto;
  padding: 0 16px;
  height: 60px;
  line-height: 60px;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  transition: color .25s ease, background-color .25s ease;
}

.header-menu .el-menu-item:hover {
  color: var(--color-primary);
  background: rgba(62, 107, 92, .07);
}

/* 聚焦态：朱砂小点 + 赭石短线 + 字重加深，替代 Element Plus 默认细绿线 */
.header-menu .el-menu-item.is-active {
  color: var(--color-ink);
  font-weight: 700;
  background: rgba(62, 107, 92, .1);
  border-bottom: none !important;
}

.header-menu .el-menu-item.is-active::before {
  content: "";
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #a63a2e;
}

.header-menu .el-menu-item.is-active::after {
  content: "";
  position: absolute;
  bottom: 10px;
  left: 50%;
  transform: translateX(-50%);
  width: 22px;
  height: 2px;
  background: var(--color-secondary);
}

/* 顶栏登录状态区 */
.header-auth {
  flex-shrink: 0;
  margin-left: var(--space-2);
}

.auth-user {
  display: inline-flex;
  align-items: center;
  background: none;
  border: 1px solid var(--color-neutral-200, #e5e7eb);
  border-radius: 6px;
  padding: var(--space-1) var(--space-3) var(--space-1) var(--space-1);
  font-size: 14px;
  color: var(--color-ink);
  cursor: pointer;
  line-height: 1.5;
}

.auth-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #ffffff;
  font-size: 14px;
  flex-shrink: 0;
}

.auth-avatar-img {
  display: block;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.auth-name {
  margin-left: var(--space-2);
  white-space: nowrap;
}

/* 顶栏登录按钮（原地弹灯箱，不跳页），样式对齐菜单项 */
.auth-login-btn {
  background: none;
  border: none;
  padding: 0 var(--space-4);
  height: 60px;
  font-size: 16px;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  color: var(--color-ink);
  cursor: pointer;
  flex-shrink: 0;
}

.auth-login-btn:hover {
  color: var(--color-primary);
}

.auth-user:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

/* 全站统一：暖宣纸底 + 宣纸纤维作为全局背景，贯通所有页面内容区与页脚 */
.app-container {
  background-color: var(--color-paper-ground);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
}

/* 极淡水墨远山 + 飞鸟：固定在视口最底处，不随滚动，始终托住屏幕 */
.app-container::before {
  content: "";
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  height: 480px;
  background: url('/images/ink-mountain.svg') bottom center / 100% auto no-repeat;
  opacity: .75;
  pointer-events: none;
  z-index: 0;
}

.app-container > .app-main,
.app-container > .app-footer {
  position: relative;
  z-index: 1;
}

/* 内容区透明；页脚用半透明宣纸，既透出固定远山又保证文字清晰 */
.app-container > .app-main {
  background: transparent;
}
.app-container > .app-footer {
  background: rgba(240, 235, 228, .45);
}

.app-main {
  background: transparent;
  padding: 0;
  margin-top: 60px;
  flex: 1;
  overflow-x: hidden;
  position: relative;
}

/* 数据源横幅 */
.source-banner {
  padding: var(--space-2) var(--space-6);
  font-size: 13px;
  border-bottom: 1px solid var(--color-neutral-200);
}

.source-banner-error {
  background: #fdf2f1;
  color: #c0392b;
}

.app-main.no-footer {
  min-height: calc(100vh - 60px);
}

.app-footer {
  /* 壹的底色：米色宣纸；文字提亮到墨色阶，解决原浅灰发灰问题 */
  background: #f0ebe4;
  color: var(--color-ink-soft);
  padding: 26px 24px 22px;
  font-size: 14px;
  height: auto !important;
}

/* 回纹压边：赭石色几何纹，呼应宗祠匾额的上下框；负 margin 抵消 app-footer 左右 padding，铺满视口宽度 */
.footer-fret {
  margin-left: -24px;
  margin-right: -24px;
  height: 10px;
  color: var(--color-secondary);
  background-image: repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 8px, currentColor 8px 10px, transparent 10px 16px);
  background-size: 16px 10px;
  opacity: .45;
}
.footer-fret-top { margin-bottom: 26px; }
.footer-fret-bottom { margin-bottom: 18px; }

/* 堂号匾额 + 双朱印：居中对称 */
.footer-hero {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 28px;
  margin-bottom: 14px;
}
.footer-seal {
  width: 52px;
  height: 52px;
  flex: none;
  background: #a63a2e;
  color: #fff;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  font-weight: 700;
  font-size: 18px;
  display: grid;
  place-items: center;
  text-align: center;
  line-height: 1.15;
  /* 印章保持端正，不做旋转 */
  border-radius: 5px;
  box-shadow: inset 0 0 0 2px #a63a2e, inset 0 0 0 3.5px rgba(255, 255, 255, .72);
}
.footer-plaque {
  display: inline-block;
  background: linear-gradient(180deg, var(--el-color-primary-dark-1), #2d3a2d);
  border: 3px solid var(--color-secondary);
  outline: 1px solid var(--color-secondary);
  outline-offset: 3px;
  color: #f0d9a0;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  font-weight: 600;
  padding: 8px 30px 10px;
  letter-spacing: .3em;
  text-indent: .3em;
  font-size: 26px;
  box-shadow: 0 5px 14px rgba(0, 0, 0, .16), inset 0 0 12px rgba(196, 148, 100, .16);
}
.footer-motto {
  text-align: center;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  font-size: 14px;
  color: var(--color-ink-soft);
  letter-spacing: .2em;
  margin-bottom: 30px;
}

.footer-content {
  max-width: 1200px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 32px;
  margin-bottom: 28px;
}

.footer-column h4 {
  color: var(--color-primary);
  font-size: 17px;
  font-weight: 600;
  margin-bottom: 14px;
  position: relative;
  padding-bottom: 8px;
}
.footer-column h4::after {
  content: "";
  position: absolute;
  left: 0;
  bottom: 0;
  width: 26px;
  height: 2px;
  background: currentColor;
  opacity: .55;
}

.footer-column p,
.footer-column a {
  color: var(--color-ink-soft);
  font-size: 13px;
  line-height: 2;
  text-decoration: none;
  display: block;
}

.footer-column a:hover {
  color: var(--color-primary);
}

.footer-bottom {
  max-width: 1200px;
  margin: 0 auto;
  text-align: center;
  font-size: 13px;
  color: var(--color-ink-muted);
}

/* 窄屏顶栏：logo 与登录区固定，菜单区横向滚动，避免 7 项挤成一团 */
@media (max-width: 900px) {
  .header-content {
    padding: 0 var(--space-3);
    gap: var(--space-2);
  }

  .logo {
    font-size: var(--text-lg);
  }

  .header-menu {
    margin-left: 0;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;
    /* 右侧轻微淡出，暗示菜单可横向滑动 */
    -webkit-mask-image: linear-gradient(90deg, #000 0 92%, transparent 100%);
    mask-image: linear-gradient(90deg, #000 0 92%, transparent 100%);
  }

  .header-menu::-webkit-scrollbar {
    display: none;
  }

  .header-menu .el-menu-item {
    padding: 0 var(--space-3);
    font-size: var(--text-sm);
    white-space: nowrap;
  }

  .auth-login-btn {
    padding: 0 var(--space-2);
    font-size: var(--text-sm);
  }

  .auth-name {
    display: none;
  }
}

@media (max-width: 560px) {
  .logo {
    font-size: var(--text-base);
  }

  .footer-content {
    grid-template-columns: 1fr;
  }

  .footer-hero {
    gap: 14px;
  }
  .footer-seal {
    width: 42px;
    height: 42px;
    font-size: 15px;
  }
  .footer-plaque {
    font-size: 20px;
    padding: 7px 16px 8px;
  }
  .footer-motto {
    letter-spacing: .1em;
    font-size: 13px;
  }
}
</style>