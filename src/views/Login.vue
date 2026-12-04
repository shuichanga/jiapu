<script setup>
import { ref, reactive, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock } from '@element-plus/icons-vue'
import { env } from '../utils/siteConfig'
import { login, register, safeRedirect } from '../utils/auth'

const router = useRouter()
const route = useRoute()

const mode = ref('login')   // 'login' | 'register'
const formRef = ref()
const loading = ref(false)
const form = reactive({
  username: '',
  password: ''
})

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

function switchMode() {
  mode.value = isRegister.value ? 'login' : 'register'
  formRef.value?.clearValidate()
}

function goAfterAuth() {
  router.push(safeRedirect(route.query.redirect))
}

async function submitAuth() {
  if (!env.apiBase) {
    ElMessage.info('用户系统即将开放，敬请期待')
    return
  }
  if (!formRef.value) return
  const valid = await formRef.value.validate().then(() => true).catch(() => false)
  if (!valid) return
  loading.value = true
  try {
    if (isRegister.value) {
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
    goAfterAuth()
  } finally {
    loading.value = false
  }
}

function goBack() {
  router.push(safeRedirect(route.query.redirect))
}
</script>

<template>
  <main class="login-page">
    <section class="login-card" aria-label="用户登录">
      <header class="login-header">
        <h1>{{ isRegister ? '注册账号' : '用户登录' }}</h1>
        <p class="login-sub">登录后可使用族谱打印与导出功能</p>
      </header>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        @submit.prevent="submitAuth"
      >
        <el-form-item label="用户名" prop="username">
          <el-input v-model="form.username" placeholder="2-32 位字母/数字/下划线/中划线" :prefix-icon="User" size="large" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="至少 6 位"
            :prefix-icon="Lock"
            size="large"
            show-password
            @keyup.enter="submitAuth"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" class="login-button" size="large" :loading="loading" @click="submitAuth">
            {{ isRegister ? '注 册' : '登 录' }}
          </el-button>
        </el-form-item>
      </el-form>

      <footer class="login-footer">
        <el-button link type="primary" @click="switchMode">
          {{ isRegister ? '已有账号？去登录' : '没有账号？注册一个' }}
        </el-button>
        <el-button link @click="goBack">返回</el-button>
      </footer>
    </section>
  </main>
</template>

<style scoped>
.login-page {
  max-width: 420px;
  margin: 0 auto;
  padding: var(--space-12) var(--space-6) var(--space-12);
}

.login-card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  padding: var(--space-8);
}

.login-header {
  text-align: center;
  margin-bottom: var(--space-6);
}

.login-header h1 {
  font-size: 24px;
  font-weight: 600;
  color: #111827;
  margin: 0 0 var(--space-2);
}

.login-sub {
  font-size: 14px;
  color: #6b7280;
  margin: 0;
}

.login-button {
  width: 100%;
}

.login-footer {
  text-align: center;
}
</style>
