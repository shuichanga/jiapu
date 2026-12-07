<script setup>
import { reactive, ref, computed, inject } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock, Close } from '@element-plus/icons-vue'
import { env } from '../utils/siteConfig'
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
    <div class="auth-container" :class="{ register: isRegister }">
      <button class="auth-close" type="button" aria-label="关闭" @click="visible = false">
        <el-icon :size="20"><Close /></el-icon>
      </button>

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
          <el-form-item label="用户名" prop="username">
            <el-input v-model="loginForm.username" placeholder="2-32 位字母/数字/下划线/中划线" :prefix-icon="User" />
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input
              v-model="loginForm.password"
              type="password"
              placeholder="至少 6 位"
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
          <el-form-item label="用户名" prop="username">
            <el-input v-model="regForm.username" placeholder="2-32 位字母/数字/下划线/中划线" :prefix-icon="User" />
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input
              v-model="regForm.password"
              type="password"
              placeholder="至少 6 位"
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
            <h3>已有账号？</h3>
            <p>直接登录，继续使用族谱排版打印与导出功能。</p>
            <el-button class="overlay-btn" @click="mode = 'login'">直接登录</el-button>
          </aside>
          <aside class="overlay-panel overlay-right">
            <h3>还没有账号？</h3>
            <p>注册一个账号，开通打印服务，随时排版导出族谱 PDF。</p>
            <el-button class="overlay-btn" @click="mode = 'register'">前往注册</el-button>
          </aside>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<style scoped>
.login-dialog :deep(.el-dialog__body) {
  padding: 0;
}

.auth-container {
  position: relative;
  width: 100%;
  height: 420px;
  overflow: hidden;
  background: #ffffff;
}

.auth-close {
  position: absolute;
  top: var(--space-3);
  right: var(--space-3);
  z-index: 200;
  display: flex;
  background: none;
  border: none;
  cursor: pointer;
  color: var(--color-neutral-400);
}

.auth-close:hover {
  color: var(--color-neutral-600);
}

/* 双表单：各占 50%，注册态登录表单滑出、注册表单滑入 */
.auth-form {
  position: absolute;
  top: 0;
  left: 0;
  width: 50%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: var(--space-6) var(--space-7);
  overflow: hidden;
  transition: transform 0.3s ease-in-out, opacity 0.3s ease-in-out;
}

.auth-form :deep(.el-form) {
  width: 100%;
}

.auth-login {
  z-index: 2;
}

/* 注册面板：默认隐藏（白底不透明，滑入后盖住滑出的登录表单），隐藏时不拦截交互 */
.auth-register {
  z-index: 1;
  opacity: 0;
  background: #ffffff;
  pointer-events: none;
}

.auth-container.register .auth-login {
  transform: translateX(100%);
}

.auth-container.register .auth-register {
  transform: translateX(100%);
  opacity: 1;
  z-index: 5;
  pointer-events: auto;
}

/* 提示层：容器 50% 换位，内层 200% 双面板反向平移（经典 sliding overlay） */
.auth-overlay {
  position: absolute;
  top: 0;
  left: 50%;
  width: 50%;
  height: 100%;
  z-index: 100;
  overflow: hidden;
  transition: transform 0.3s ease-in-out;
}

.auth-container.register .auth-overlay {
  transform: translateX(-100%);
}

.auth-overlay-inner {
  position: relative;
  width: 200%;
  height: 100%;
  left: -100%;   /* 默认显示 inner 右半（「还没有账号？」，登录态提示） */
  transition: transform 0.3s ease-in-out;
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
  justify-content: center;
  align-items: center;
  text-align: center;
  padding: var(--space-6);
  background: var(--color-primary);
  color: #ffffff;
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
}

.overlay-panel .overlay-btn {
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.7);
  color: #ffffff;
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
}

.auth-sub {
  font-size: var(--text-sm);
  color: var(--color-neutral-500);
  margin: 0 0 var(--space-5);
}

.auth-submit {
  width: 100%;
}

@media (max-width: 640px) {
  .auth-container {
    height: 440px;
  }

  .auth-form {
    padding: var(--space-5);
  }
}
</style>
