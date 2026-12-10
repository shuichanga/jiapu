<template>
  <el-container class="app-container">
    <el-header class="app-header">
      <div class="header-content">
        <h1 class="logo">
          <img class="logo-favicon" :src="siteFavicon" alt="" />
          <span>{{ siteConfig.copy.siteName }}</span>
        </h1>
        <el-menu
          mode="horizontal"
          :router="true"
          :default-active="activeMenu"
          class="header-menu"
        >
          <el-menu-item index="/">首页</el-menu-item>
          <el-menu-item index="/management">人员管理</el-menu-item>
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
    
    <el-main class="app-main" :class="{ 'no-footer': !isHomePage }">
      <!-- 数据源横幅：仅在线库加载失败时提示（不阻塞本地功能）；正常只读展示不打扰访客 -->
      <div v-if="state.onlineError" class="source-banner source-banner-error">
        在线库加载失败：{{ state.onlineError }} · 可新建本地族谱或打开本地文件
      </div>
      <router-view />

      <!-- 全局登录/注册灯箱 -->
      <LoginDialog />
    </el-main>
    
    <el-footer class="app-footer" v-if="isHomePage">
      <div class="footer-content">
        <div class="footer-column">
          <h4>快速链接</h4>
          <router-link to="/">首页</router-link>
          <router-link to="/chart">吊线图</router-link>
          <router-link to="/management">人员管理</router-link>          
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
      <div class="footer-bottom">
        <p>© 2026 {{ siteConfig.copy.siteName }} · 版权所有</p>
      </div>
    </el-footer>
  </el-container>

  <!-- 全局照片目录设置对话框 -->
  <el-dialog
    v-model="photosDirDialogVisible"
    title="设置照片存储目录"
    width="420px"
    :close-on-click-modal="false"
    :show-close="false"
    :close-on-press-escape="false"
    class="photos-dir-dialog"
  >
    <div class="dialog-content">
      <el-icon class="dialog-icon" :size="48" color="#508674"><FolderOpened /></el-icon>
      <p class="dialog-text">
        请选择数据库文件所在的文件夹以设置照片存储路径。
      </p>
      <p class="dialog-tip">
        照片将保存在该文件夹下的 <strong>photos</strong> 子文件夹中，<br>
        如果没有该文件夹，系统将自动创建。
      </p>
    </div>
    <template #footer>
      <div class="dialog-footer">
        <el-button @click="handleSkipPhotosDir">跳过</el-button>
        <el-button type="primary" @click="handleSelectPhotosDir" :loading="selectingDir">
          选择目录
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, provide, ref, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { FolderOpened } from '@element-plus/icons-vue'
import { useStore } from './utils/store'
import { GenealogyDB } from './utils/db'
import { siteConfig, loadSiteConfig, applySeo, isPrivate, env, siteFavicon } from './utils/siteConfig'
import { authState, logout, refreshMe } from './utils/auth'
import LoginDialog from './components/LoginDialog.vue'

const route = useRoute()
const router = useRouter()
const activeMenu = computed(() => route.path)
const isHomePage = computed(() => route.path === '/')
/* 页脚「关于我们」按行拆分，内容由设置表格 copy.about 覆盖 */
const aboutLines = computed(() => String(siteConfig.copy.about || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean))
/* 顶栏头像：有真实头像显示图片，否则取用户名首字 */
const avatarChar = computed(() => (authState.username || '客').charAt(0))

/* 会话恢复：有 token 时同步一次最新权限 */
onMounted(() => { if (authState.token) refreshMe().catch(() => {}) })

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

  // 私版：启动拉取在线库只读展示；失败明确提示，不阻塞本地功能
  if (isPrivate() && env.dbOnlineUrl) {
    try {
      await GenealogyDB.loadOnlineDb(env.dbOnlineUrl)
      actions.setDbSource('online')
      actions.setDbLoaded(true)
    } catch (e) {
      actions.setOnlineError(e?.message || String(e))
      actions.setDbSource('none')
      actions.setDbLoaded(false)
    }
  }
})

// 提供全局状态管理（state/actions 已在上方 openLogin 处解构）
provide('store', { state, actions })

// 照片目录设置对话框
const photosDirDialogVisible = ref(false)
const selectingDir = ref(false)

// 监听数据库加载状态，加载成功后提示设置照片目录（在线库只读模式不需要）
watch(() => state.dbLoaded, (newVal) => {
  if (newVal && !GenealogyDB.hasPhotosDirectory() && GenealogyDB.getDbSource() !== 'online') {
    // 数据库已加载，但照片目录未设置，显示对话框
    photosDirDialogVisible.value = true
  }
})

// 跳过设置照片目录
const handleSkipPhotosDir = () => {
  photosDirDialogVisible.value = false
  ElMessage.info('未设置照片目录，照片功能将不可用')
}

// 选择照片目录
const handleSelectPhotosDir = async () => {
  if (!window.showDirectoryPicker) {
    ElMessage.error('您的浏览器不支持目录选择功能')
    return
  }

  selectingDir.value = true
  try {
    // 打开目录选择器
    const dirHandle = await window.showDirectoryPicker()
    
    // 检测是否已存在 photos 文件夹
    let photosExists = false
    try {
      await dirHandle.getDirectoryHandle('photos', { create: false })
      photosExists = true
    } catch (e) {
      photosExists = false
    }

    // 设置数据库目录句柄（同时会设置 photosDirHandle）
    await GenealogyDB.setDirectoryHandle(dirHandle)

    if (!photosExists) {
      // 自动创建 photos 文件夹
      const created = await GenealogyDB.createPhotosDirectory()
      if (!created) {
        ElMessage.error('创建照片目录失败')
        selectingDir.value = false
        return
      }
    }
    
    photosDirDialogVisible.value = false
    ElMessage.success('照片目录设置成功，照片功能已启用')
  } catch (err) {
    if (err.name !== 'AbortError') {
      console.error('设置照片目录失败:', err)
      ElMessage.error('设置照片目录失败: ' + err.message)
    }
  } finally {
    selectingDir.value = false
  }
}
</script>

<style scoped>
.app-container {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-header {
  background: rgba(255, 255, 255, 0.5);
  padding: 0;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 1000;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(10px);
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
  color: var(--color-ink);
  font-size: 16px;
  min-width: auto;
  padding: 0 16px;
  height: 60px;
  line-height: 60px;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}

.header-menu .el-menu-item:hover,
.header-menu .el-menu-item.is-active {
  color: #508674;
  background: rgba(255, 255, 255, 0.1);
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
  background: #508674;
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
  color: #508674;
}

.auth-user:hover {
  border-color: #508674;
  color: #508674;
}

.app-main {
  background: #f3f7f5;
  padding: 0;
  margin-top: 60px;
  flex: 1;
  overflow-x: hidden;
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
  background: #f0ebe4;
  color: #a0a8a0;
  padding: 48px 16px 24px;
  font-size: 14px;
  height: auto !important;
}

.footer-content {
  max-width: 1200px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 32px;
  margin-bottom: 32px;
}

.footer-column h4 {
  color: #508674;
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 16px;
}

.footer-column p,
.footer-column a {
  color: #a0a8a0;
  font-size: 13px;
  line-height: 2;
  text-decoration: none;
  display: block;
}

.footer-column a:hover {
  color: #508674;
}

.footer-bottom {
  text-align: center;
  padding-top: 24px;
  border-top: 1px solid #3d4a3d;
  font-size: 14px;
  color: #a0a8a0;
}

/* 照片目录设置对话框样式 */
:deep(.photos-dir-dialog .el-dialog__body) {
  padding-top: 10px;
  padding-bottom: 10px;
}

.dialog-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 16px;
}

.dialog-icon {
  margin-bottom: 8px;
}

.dialog-text {
  font-size: 16px;
  color: #303133;
  margin: 0;
  line-height: 1.5;
}

.dialog-tip {
  font-size: 14px;
  color: #606266;
  margin: 0;
  line-height: 1.6;
}

.dialog-tip strong {
  color: #508674;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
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
}
</style>