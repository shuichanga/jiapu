<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { env } from '../utils/siteConfig'
import { authState, refreshMe } from '../utils/auth'

/* 支付结果确认页（收银台同步回跳落地页）：
 * 只把回跳订单号当索引用，结果以服务端查单为准，不信任回跳参数 */
const route = useRoute()
const router = useRouter()

/* 支付宝回跳会在 returnUrl 后追加自己的参数，out_trade_no 会出现两次 →
 * vue-router 解析成数组。必须取第一个值，否则 String(数组) 会拼出双倍订单号 */
const outTradeNo = computed(() => {
  const raw = route.query.out_trade_no
  const first = Array.isArray(raw) ? String(raw[0] ?? '') : String(raw ?? '')
  return first.replace(/[^A-Za-z0-9]/g, '')
})
const status = ref('checking') // checking | paid | pending | timeout | invalid
let timer = null
let times = 0

function stopPolling() {
  if (timer) { clearInterval(timer); timer = null }
}

async function checkOnce() {
  try {
    const res = await fetch(`${env.apiBase}/api/pay/orders/${encodeURIComponent(outTradeNo.value)}`)
    const data = await res.json()
    if (data.status === 'PAID') {
      status.value = 'paid'
      stopPolling()
      /* 支付回调可能晚于轮询命中：再刷一次会话拿最新权限 */
      if (authState.token) refreshMe().catch(() => {})
      return
    }
    if (data.status === 'CLOSED') { status.value = 'pending'; stopPolling(); return }
  } catch { /* 网络抖动忽略 */ }
  times++
  if (times > 150) { status.value = 'timeout'; stopPolling() }
}

onMounted(() => {
  if (!env.apiBase || !outTradeNo.value) {
    status.value = 'invalid'
    return
  }
  timer = setInterval(checkOnce, 2000)
  checkOnce()
})
onUnmounted(stopPolling)
</script>

<template>
  <main class="result-page">
    <section class="result-card" aria-label="支付结果">
      <template v-if="status === 'checking'">
        <h1>正在确认支付结果…</h1>
        <p class="tip">请勿关闭页面，确认完成后将自动更新状态。</p>
      </template>
      <template v-else-if="status === 'paid'">
        <h1 class="paid">支付成功</h1>
        <p class="tip">打印权限已开通，可立即使用。</p>
        <div class="result-actions">
          <el-button type="primary" @click="router.push('/print')">去排版打印</el-button>
          <el-button @click="router.push('/account')">查看用户中心</el-button>
        </div>
      </template>
      <template v-else-if="status === 'pending'">
        <h1>订单未完成支付</h1>
        <p class="tip">订单尚未支付或已关闭，如需购买请返回定价页重新下单。</p>
        <div class="result-actions">
          <el-button type="primary" @click="router.push('/pricing')">返回定价页</el-button>
          <el-button v-if="authState.token" @click="router.push('/account')">查看用户中心</el-button>
        </div>
      </template>
      <template v-else-if="status === 'timeout'">
        <h1>确认超时</h1>
        <p class="tip">订单结果未同步，若已完成支付，请稍后在用户中心查看权限。</p>
        <div class="result-actions">
          <el-button type="primary" @click="router.push('/account')">查看用户中心</el-button>
          <el-button @click="router.push('/pricing')">返回定价页</el-button>
        </div>
      </template>
      <template v-else>
        <h1>缺少订单信息</h1>
        <p class="tip">请从订单页重新进入，或返回定价页重新下单。</p>
        <div class="result-actions">
          <el-button type="primary" @click="router.push('/pricing')">返回定价页</el-button>
        </div>
      </template>
    </section>
  </main>
</template>

<style scoped>
.result-page {
  max-width: 560px;
  margin: 0 auto;
  padding: var(--space-8) var(--space-6) var(--space-8);
}

.result-card {
  background: var(--color-surface-glass);
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  padding: var(--space-8);
  text-align: center;
}

.result-card h1 {
  font-size: 22px;
  font-weight: 600;
  color: #111827;
  margin: 0 0 var(--space-4);
}

.result-card h1.paid {
  color: #16a34a;
}

.tip {
  font-size: 14px;
  color: #6b7280;
  margin: 0 0 var(--space-6);
}

.result-actions {
  display: flex;
  justify-content: center;
  gap: var(--space-3);
}
</style>
