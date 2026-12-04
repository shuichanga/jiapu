<script setup>
import { ref, reactive } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock } from '@element-plus/icons-vue'
import { env } from '../utils/siteConfig'

const router = useRouter()
const route = useRoute()

const formRef = ref()
const loading = ref(false)
const form = reactive({
  username: '',
  password: ''
})

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

async function handleLogin() {
  if (!formRef.value) return
  await formRef.value.validate((valid) => {
    if (!valid) return
    /* 阶段 5 接入后端登录接口（AUTH），当前为占位提示 */
    if (!env.apiBase) {
      ElMessage.info('用户系统即将开放，敬请期待')
      return
    }
    ElMessage.info('用户系统即将开放，敬请期待')
  })
}

function goBack() {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
  router.push(redirect)
}
</script>

<template>
  <main class="login-page">
    <section class="login-card" aria-label="用户登录">
      <header class="login-header">
        <h1>用户登录</h1>
        <p class="login-sub">登录后可使用族谱打印与导出功能</p>
      </header>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        @submit.prevent="handleLogin"
      >
        <el-form-item label="用户名" prop="username">
          <el-input v-model="form.username" placeholder="请输入用户名" :prefix-icon="User" size="large" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            :prefix-icon="Lock"
            size="large"
            show-password
            @keyup.enter="handleLogin"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" class="login-button" size="large" :loading="loading" @click="handleLogin">
            登 录
          </el-button>
        </el-form-item>
      </el-form>

      <footer class="login-footer">
        <el-button link type="primary" @click="goBack">返回首页</el-button>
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
