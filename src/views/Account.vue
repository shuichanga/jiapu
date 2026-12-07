<script setup>
import { computed, inject, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { authState, logout, refreshMe, hasPrintPerm } from '../utils/auth'
import { env } from '../utils/siteConfig'

const router = useRouter()
const { state } = inject('store')

onMounted(() => { if (authState.token) refreshMe().catch(() => {}) })

const PLAN_NAMES = {
  count: '打印次数包',
  month: '月度会员',
  year: '年度会员',
  forever: '永久授权'
}

/* 显示口径：打印权限只显示 有/无；套餐单独一行；有效期按套餐——
 * 次数包只显示剩余次数（不显示时间），月度/年度显示到期日期，永久显示"永久" */
const printText = computed(() => authState.perm.print ? '有' : '无')
const planText = computed(() => PLAN_NAMES[authState.plan] || '—')
const validityText = computed(() => {
  const perm = authState.perm
  if (!perm.print) return '—'
  if (perm.quota != null) {
    const remaining = Math.max(0, Number(perm.quota) - Number(perm.used || 0))
    return `剩余 ${remaining}/${perm.quota} 次`
  }
  if (perm.expiresAt) return '至 ' + perm.expiresAt.slice(0, 10)
  return '永久'
})
const syncText = computed(() => authState.perm.sync ? '有' : '无')
const dbText = computed(() => state.readOnly ? '在线库（只读）' : state.dbLoaded ? '本地库' : '未打开')

async function handleLogout() {
  await logout()
  ElMessage.success('已退出登录')
  router.push('/')
}

/* 头像：取用户名首字 */
const avatarChar = computed(() => (authState.username || '客').charAt(0))
</script>

<template>
  <main class="account-page">
    <section class="account-card" aria-label="用户中心">
      <header class="account-header">
        <div class="account-avatar" aria-hidden="true">{{ avatarChar }}</div>
        <h1>用户中心</h1>
        <p class="account-name">{{ authState.username || '未登录' }}</p>
      </header>

      <template v-if="authState.token">
        <article class="perm-card">
          <h2>账号信息</h2>
          <dl class="perm-rows">
            <div class="perm-row">
              <dt>用户名</dt>
              <dd>{{ authState.username }}</dd>
            </div>
            <div class="perm-row">
              <dt>打印权限</dt>
              <dd :class="{ 'perm-on': authState.perm.print }">{{ printText }}</dd>
            </div>
            <div class="perm-row">
              <dt>当前套餐</dt>
              <dd>{{ planText }}</dd>
            </div>
            <div class="perm-row">
              <dt>有效期</dt>
              <dd>{{ validityText }}</dd>
            </div>
            <div class="perm-row">
              <dt>在线库发布</dt>
              <dd :class="{ 'perm-on': authState.perm.sync }">{{ syncText }}</dd>
            </div>
            <div class="perm-row">
              <dt>当前数据源</dt>
              <dd>{{ dbText }}</dd>
            </div>
          </dl>
        </article>

        <footer class="account-actions">
          <el-button v-if="!hasPrintPerm()" type="primary" @click="router.push('/pricing')">开通打印服务</el-button>
          <el-button v-else type="primary" @click="router.push('/print')">去排版打印</el-button>
          <el-button v-if="authState.perm.sync" @click="router.push('/management')">人员管理</el-button>
          <el-button type="danger" plain @click="handleLogout">退出登录</el-button>
        </footer>
        <p v-if="!env.apiBase" class="account-tip">当前站点未配置 API_BASE，账号信息为本地缓存，不代表服务端状态。</p>
      </template>

      <template v-else>
        <el-empty description="尚未登录">
          <el-button type="primary" @click="router.push('/login')">前往登录</el-button>
        </el-empty>
      </template>
    </section>
  </main>
</template>

<style scoped>
.account-page {
  max-width: 560px;
  margin: 0 auto;
  padding: var(--space-8) var(--space-6) var(--space-8);
}

.account-card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  padding: var(--space-8);
}

.account-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.account-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: #508674;
  color: #ffffff;
  font-size: 20px;
  font-weight: 600;
  margin-bottom: var(--space-3);
}

.account-header h1 {
  font-size: 24px;
  font-weight: 600;
  color: #111827;
  margin: 0 0 var(--space-2);
}

.account-name {
  font-size: 14px;
  color: #6b7280;
  margin: 0 0 var(--space-6);
}

.account-card h2 {
  font-size: 16px;
  font-weight: 600;
  color: #111827;
  margin: 0 0 var(--space-4);
}

.perm-rows {
  margin: 0;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  overflow: hidden;
}

.perm-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: var(--space-3) var(--space-4);
}

.perm-row + .perm-row {
  border-top: 1px solid #e5e7eb;
}

.perm-row dt {
  font-size: 14px;
  color: #6b7280;
}

.perm-row dd {
  margin: 0;
  font-size: 14px;
  color: #111827;
}

.perm-row dd.perm-on {
  color: #4a8b6f;
  font-weight: 600;
}

.account-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-3);
  margin-top: var(--space-6);
}

.account-tip {
  font-size: 12px;
  color: #9ca3af;
  margin: var(--space-4) 0 0;
}
</style>
