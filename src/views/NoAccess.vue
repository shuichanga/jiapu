<script setup>
/* 无访问权限提示页：已登录但无族谱查看权时展示。
 * 给出明确的申请方式（联系站长邮箱），不回登录页让用户反复输密码。 */
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { siteConfig } from '../utils/siteConfig'
import { authState } from '../utils/auth'

const router = useRouter()
const contactEmail = computed(() => siteConfig.copy.contactEmail || '')
const displayName = computed(() => authState.nickname || authState.username || '宗亲')
const mailHref = computed(() => contactEmail.value
  ? `mailto:${contactEmail.value}?subject=${encodeURIComponent('申请族谱查看权限')}`
  : '')
</script>

<template>
  <main class="noaccess-page">
    <div class="noaccess-card">
      <div class="noaccess-icon" aria-hidden="true">
        <svg viewBox="0 0 64 64" width="64" height="64" fill="none" stroke="currentColor" stroke-width="3">
          <rect x="14" y="28" width="36" height="26" rx="5" />
          <path d="M22 28v-7a10 10 0 0 1 20 0v7" />
          <circle cx="32" cy="40" r="3" fill="currentColor" stroke="none" />
        </svg>
      </div>
      <h1>暂无访问权限</h1>
      <p class="noaccess-lead">{{ displayName }}，您好。饶氏族谱仅对获得授权的宗亲开放查看。</p>
      <p class="noaccess-sub" v-if="!contactEmail">如需查阅，请联系站长开通查看权限。</p>
      <p class="noaccess-sub" v-else>如需查阅，请联系站长申请开通；申请时请注明您的注册用户名（{{ displayName }}）。</p>
      <div class="noaccess-actions">
        <a v-if="mailHref" class="noaccess-btn primary" :href="mailHref">
          <span class="noaccess-mail" aria-hidden="true">✉</span> 申请查看权限
        </a>
        <button class="noaccess-btn" type="button" @click="router.push('/')">返回首页</button>
      </div>
      <p class="noaccess-email" v-if="contactEmail">联系邮箱：{{ contactEmail }}</p>
    </div>
  </main>
</template>

<style scoped>
.noaccess-page {
  min-height: calc(100vh - 60px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-6);
  background: transparent;
}
.noaccess-card {
  max-width: 460px;
  width: 100%;
  background: var(--color-surface-glass, #fff);
  border: none;
  border-radius: 2px;
  padding: var(--space-8, 40px) var(--space-6);
  text-align: center;
}
.noaccess-icon {
  color: var(--color-primary);
  display: inline-flex;
  margin-bottom: var(--space-4);
}
.noaccess-card h1 {
  font-size: 22px;
  margin: 0 0 var(--space-3);
  color: var(--color-ink);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
}
.noaccess-card p {
  color: var(--color-neutral-700);
  line-height: 1.8;
  margin: 0 0 var(--space-2);
  font-size: 15px;
}
.noaccess-actions {
  display: flex;
  gap: var(--space-3);
  justify-content: center;
  flex-wrap: wrap;
  margin-top: var(--space-6);
}
.noaccess-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 22px;
  border-radius: 8px;
  border: 1px solid var(--color-primary);
  background: transparent;
  color: var(--color-primary);
  font-size: 15px;
  text-decoration: none;
  cursor: pointer;
}
.noaccess-btn.primary {
  background: var(--color-primary);
  color: #fff;
}
.noaccess-btn:hover { opacity: 0.9; }
.noaccess-email { margin-top: var(--space-5); font-size: 13px; color: var(--color-neutral-500); }
</style>
