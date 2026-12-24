<script setup>
import { reactive, ref, computed, inject } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock } from '@element-plus/icons-vue'
import { env, siteConfig, siteFavicon } from '../utils/siteConfig'
import { login, register } from '../utils/auth'

/* 全局登录/注册灯箱：经典双面板滑动结构（双表单 absolute + 200% 提示层反向滑动）。
 * 登录态：登录表单在左、提示层在右显示「还没有账号？」；
 * 注册态：表单滑到右侧、提示层滑到左侧显示「已有账号？」。
 * loginDialogRedirect 有值时（如 /login 直链带 redirect）成功后跳转，否则留在原地。 */
const router = useRouter()
const { state, actions } = inject('store')

const visible = computed({
  get: () => state.loginDialogOpen,
  set: (v) => {
    if (v) actions.openLoginDialog(state.loginDialogRedirect)
    else actions.closeLoginDialog()
  }
})

const mode = ref('login')   // 'login' | 'register'
const loading = ref(false)
const loginFormRef = ref()
const regFormRef = ref()
const loginForm = reactive({ username: '', password: '' })
const regForm = reactive({ username: '', password: '' })

const rules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { pattern: /^[A-Za-z0-9_-]{2,32}$/, message: '用户名 2-32 位，仅字母/数字/下划线/中划线', trigger: 'blur' }
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, max: 128, message: '密码 6-128 位', trigger: 'blur' }
  ]
}

const isRegister = computed(() => mode.value === 'register')

async function doAuth(form, formRefEl, isReg) {
  if (!env.apiBase) {
    ElMessage.info('用户系统即将开放，敬请期待')
    return
  }
  if (!formRefEl) return
  const valid = await formRefEl.validate().then(() => true).catch(() => false)
  if (!valid) return
  loading.value = true
  try {
    if (isReg) {
      const r = await register(form.username.trim(), form.password)
      if (!r.ok) {
        ElMessage.error(r.message || '注册失败，请稍后重试')
        return
      }
      ElMessage.success('注册成功，已自动登录')
    }
    const r = await login(form.username.trim(), form.password)
    if (!r.ok) {
      ElMessage.error(r.message || '登录失败，请稍后重试')
      return
    }
    if (!isReg) ElMessage.success('登录成功')
    const redirect = state.loginDialogRedirect
    actions.closeLoginDialog()
    if (redirect) router.push(redirect)
  } finally {
    loading.value = false
  }
}

const submitLogin = () => doAuth(loginForm, loginFormRef.value, false)
const submitRegister = () => doAuth(regForm, regFormRef.value, true)
</script>

<template>
  <el-dialog
    v-model="visible"
    width="min(720px, 94vw)"
    align-center
    destroy-on-close
    class="login-dialog"
    :show-close="false"
  >
    <!-- 手机端用顶部标签切换登录/注册，替代桌面端的左右滑层 -->
    <nav class="auth-mobile-tabs" aria-label="登录或注册">
      <button type="button" :class="{ active: !isRegister }" @click="mode = 'login'">登录</button>
      <button type="button" :class="{ active: isRegister }" @click="mode = 'register'">注册</button>
    </nav>
    <div class="auth-container" :class="{ register: isRegister }">

      <!-- 左：登录表单（注册态整体滑出右侧） -->
      <section class="auth-form auth-login" aria-label="用户登录">
        <h2 class="auth-title">用户登录</h2>
        <p class="auth-sub">登录后可使用族谱打印与导出功能</p>
        <el-form
          ref="loginFormRef"
          :model="loginForm"
          :rules="rules"
          label-position="top"
          @submit.prevent="submitLogin"
        >
          <el-form-item prop="username">
            <el-input v-model="loginForm.username" placeholder="用户名" :prefix-icon="User" />
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="loginForm.password"
              type="password"
              placeholder="密码（至少 6 位）"
              :prefix-icon="Lock"
              show-password
              @keyup.enter="submitLogin"
            />
          </el-form-item>
          <el-button type="primary" class="auth-submit" :loading="loading" @click="submitLogin">
            登 录
          </el-button>
        </el-form>
      </section>

      <!-- 右：注册表单（默认隐藏，注册态滑入右侧） -->
      <section class="auth-form auth-register" aria-label="注册账号">
        <h2 class="auth-title">注册账号</h2>
        <p class="auth-sub">注册后自动登录，开通打印服务即可使用</p>
        <el-form
          ref="regFormRef"
          :model="regForm"
          :rules="rules"
          label-position="top"
          @submit.prevent="submitRegister"
        >
          <el-form-item prop="username">
            <el-input v-model="regForm.username" placeholder="用户名（2-32 位字母/数字/下划线/中划线）" :prefix-icon="User" />
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="regForm.password"
              type="password"
              placeholder="密码（至少 6 位）"
              :prefix-icon="Lock"
              show-password
              @keyup.enter="submitRegister"
            />
          </el-form-item>
          <el-button type="primary" class="auth-submit" :loading="loading" @click="submitRegister">
            注 册
          </el-button>
        </el-form>
      </section>

      <!-- 滑动提示层：外层容器平移换位，内层 200% 双面板反向平移 -->
      <div class="auth-overlay" aria-hidden="true">
        <div class="auth-overlay-inner">
          <aside class="overlay-panel overlay-left">
            <div class="overlay-deco deco-fill" aria-hidden="true"></div>
            <div class="overlay-deco deco-diamond" aria-hidden="true"></div>
            <div class="overlay-deco deco-ring" aria-hidden="true"></div>
            <header class="overlay-brandrow">
              <img class="overlay-favicon" :src="siteFavicon" alt="" />
              <span class="overlay-sitename">{{ siteConfig.copy?.siteName || '天下族谱' }}</span>
            </header>
            <div class="overlay-body">
              <h3>已有账号？</h3>
              <p>直接登录，继续使用族谱排版打印与导出功能。</p>
              <el-button class="overlay-btn" @click="mode = 'login'">直接登录</el-button>
            </div>
          </aside>
          <aside class="overlay-panel overlay-right">
            <div class="overlay-deco deco-fill" aria-hidden="true"></div>
            <div class="overlay-deco deco-diamond" aria-hidden="true"></div>
            <div class="overlay-deco deco-ring" aria-hidden="true"></div>
            <header class="overlay-brandrow">
              <img class="overlay-favicon" :src="siteFavicon" alt="" />
              <span class="overlay-sitename">{{ siteConfig.copy?.siteName || '天下族谱' }}</span>
            </header>
            <div class="overlay-body">
              <h3>还没有账号？</h3>
              <p>注册一个账号，开通打印服务，随时排版导出族谱 PDF。</p>
              <el-button class="overlay-btn" @click="mode = 'register'">前往注册</el-button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<style>
/* el-dialog 本体样式：custom class 透传在 .el-dialog 元素自身，scoped :deep 只命中后代，
   故 dialog 根的 padding/圆角须用全局样式（teleport 到 body 后此类名唯一） */
.login-dialog.el-dialog {
  padding: 0 !important;
  border-radius: 8px;
  overflow: hidden;
}

.login-dialog .el-dialog__header,
.login-dialog .el-dialog__footer {
  display: none;
}

.login-dialog .el-dialog__body {
  padding: 0 !important;
}
</style>

<style scoped>
.auth-container {
  position: relative;
  width: 100%;
  height: 420px;
  overflow: hidden;
  background: var(--color-surface-glass);
}

/* 双表单：宽 60%（1:1.5），注册态滑到右侧 40% 起（平移 66.67% 自宽 = 容器 40%） */
.auth-form {
  position: absolute;
  top: 0;
  left: 0;
  width: 60%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: var(--space-6) var(--space-8);
  overflow: hidden;
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.auth-form :deep(.el-form) {
  width: 100%;
  max-width: 320px;
  margin: 0 auto;
}

.auth-form :deep(.el-form-item) {
  margin-bottom: var(--space-4);
}

.auth-login {
  z-index: 2;
}

/* 注册面板：默认隐藏（宣纸底不透明，滑入后盖住滑出的登录表单），隐藏时不拦截交互 */
.auth-register {
  z-index: 1;
  opacity: 0;
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
  pointer-events: none;
}

.auth-container.register .auth-login {
  transform: translateX(66.67%);
}

.auth-container.register .auth-register {
  transform: translateX(66.67%);
  opacity: 1;
  z-index: 5;
  pointer-events: auto;
}

/* 提示层：容器 50% 换位，内层 200% 双面板反向平移（经典 sliding overlay） */
/* 提示层：占容器 40%（1:1.5），注册态滑到左端（平移 150% 自宽 = 容器 60%）；内层 200% 双面板反向平移 */
.auth-overlay {
  position: absolute;
  top: 0;
  left: 60%;
  width: 40%;
  height: 100%;
  z-index: 100;
  overflow: hidden;
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.auth-container.register .auth-overlay {
  transform: translateX(-150%);
}

.auth-overlay-inner {
  position: relative;
  width: 200%;
  height: 100%;
  left: -100%;   /* 默认显示 inner 右半（「还没有账号？」，登录态提示） */
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

/* 注册态：容器滑到左半，inner 右移一个容器宽，视野切到 inner 左半（「已有账号？」） */
.auth-container.register .auth-overlay-inner {
  transform: translateX(50%);
}

.overlay-panel {
  position: absolute;
  top: 0;
  width: 50%;
  height: 100%;
  display: flex;
  flex-direction: column;
  text-align: center;
  overflow: hidden;
  /* 参考图：主题色系对角渐变 */
  background: linear-gradient(135deg, #47836e 0%, #5f9d86 55%, #7fb8a0 100%);
  color: #ffffff;
}

/* 低透明度几何装饰（参考图圆/菱形散布） */
.overlay-deco {
  position: absolute;
  pointer-events: none;
}

.deco-fill {
  left: -48px;
  bottom: -48px;
  width: 160px;
  height: 160px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
}

.deco-diamond {
  right: var(--space-6);
  top: var(--space-8);
  width: 16px;
  height: 16px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.14);
  transform: rotate(45deg);
}

.deco-ring {
  right: var(--space-8);
  bottom: var(--space-7);
  width: 12px;
  height: 12px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 50%;
}

/* 左上角品牌行：小图标 + 站名（参考图 Digprelia 版式） */
.overlay-brandrow {
  position: absolute;
  top: var(--space-4);
  left: var(--space-4);
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.overlay-favicon {
  display: block;
  width: 20px;
  height: 20px;
  border-radius: 4px;
}

.overlay-sitename {
  color: rgba(255, 255, 255, 0.92);
  font-size: var(--text-xs);
  letter-spacing: 0.05em;
}

.overlay-body {
  position: relative;
  margin: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--space-6) var(--space-5);
}

.overlay-left {
  left: 0;
}

.overlay-right {
  right: 0;
}

.overlay-panel h3 {
  font-size: var(--text-xl);
  font-weight: 600;
  margin: 0 0 var(--space-3);
}

.overlay-panel p {
  font-size: var(--text-sm);
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.85);
  margin: 0 0 var(--space-5);
  max-width: 200px;
}

.overlay-panel .overlay-btn {
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.7);
  color: #ffffff;
  border-radius: 999px;
}

.overlay-panel .overlay-btn:hover {
  background: rgba(255, 255, 255, 0.15);
  border-color: #ffffff;
  color: #ffffff;
}

.auth-title {
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--color-neutral-900);
  margin: 0 0 var(--space-2);
  text-align: center;
  font-family: 'Noto Serif SC', 'Source Han Serif SC', 'SimSun', serif;
}

.auth-sub {
  font-size: var(--text-sm);
  color: var(--color-neutral-500);
  margin: 0 0 var(--space-5);
  text-align: center;
}

.auth-submit {
  /* 与绿板按钮同大：宽随文字自适应、水平居中 */
  width: auto;
  display: block;
  margin: 0 auto;
  padding-left: var(--space-6);
  padding-right: var(--space-6);
  border-radius: 999px;
}

.auth-mobile-tabs { display: none; }

@media (max-width: 640px) {
  .auth-mobile-tabs {
    display: flex;
    border-bottom: 1px solid rgba(196, 148, 100, .28);
  }
  .auth-mobile-tabs button {
    flex: 1;
    min-height: 46px;
    border: none;
    background: transparent;
    font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
    font-size: var(--text-base);
    color: var(--color-ink-soft);
    cursor: pointer;
  }
  .auth-mobile-tabs button.active {
    color: var(--color-cinnabar);
    font-weight: 600;
    box-shadow: inset 0 -2px 0 var(--color-cinnabar);
  }

  .auth-container { height: auto; min-height: 360px; }
  /* 窄屏不再左右滑动：当前表单全宽显示，隐藏提示滑层 */
  .auth-form {
    position: relative;
    width: 100%;
    height: auto;
    padding: var(--space-5) var(--space-4);
    opacity: 1;
    transform: none;
    pointer-events: auto;
  }
  .auth-form.auth-register,
  .auth-container.register .auth-login { display: none; }
  .auth-container.register .auth-register { display: flex; }
  .auth-overlay { display: none; }
  .auth-submit { min-height: 44px; }
}
</style>
