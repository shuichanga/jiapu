<script setup>
import { computed, onUnmounted, ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { env } from '../utils/siteConfig'
import { authState, refreshMe } from '../utils/auth'

const route = useRoute()
const router = useRouter()

/* 套餐数据：优先拉服务端生效价（后台改价即时反映），服务端不可用回退本地默认价 */
const fallbackPlans = {
  count: { name: '打印次数包', price: '9.90', desc: '不限期，每次打印/导出扣一次' },
  month: { name: '月度会员', price: '12.90', desc: '30 天内不限次排版打印' },
  year: { name: '年度会员', price: '29.90', desc: '一年内不限次排版打印，适合多卷编修' },
  forever: { name: '永久授权', price: '99.00', desc: '一次购买，永久使用全部打印功能' }
}
const plans = ref(fallbackPlans)

onMounted(async () => {
  if (!env.apiBase) return
  try {
    const res = await fetch(env.apiBase + '/api/pay/plans')
    if (!res.ok) return
    const data = await res.json()
    if (!Array.isArray(data.plans)) return
    const merged = {}
    for (const p of data.plans) {
      const base = fallbackPlans[p.id]
      if (!base) continue
      merged[p.id] = { ...base, name: p.name || base.name, price: p.price, desc: p.desc || base.desc }
    }
    if (Object.keys(merged).length) plans.value = merged
  } catch { /* 服务端不可用回退默认价 */ }
})

const planId = computed(() => route.query.plan && plans.value[route.query.plan] ? route.query.plan : 'year')
const plan = computed(() => plans.value[planId.value])

const payMethod = ref('alipay')
const agreed = ref(true)
const submitting = ref(false)

function backToPricing() {
  router.push('/pricing')
}

async function submitPay() {
  if (!agreed.value) {
    ElMessage.warning('请先阅读并同意服务协议')
    return
  }
  /* 阶段 5：后端已就绪时真实下单；未配置 API_BASE 时保留占位提示 */
  if (!env.apiBase) {
    ElMessage.info('支付通道接入中，敬请期待')
    return
  }
  /* 下单绑定登录账号：支付回调后按订单自动开通该账号的打印权限 */
  if (!authState.token) {
    try {
      await ElMessageBox.confirm(
        '支付需要先登录账号，支付成功后权限会自动开通到该账号。',
        '需要登录',
        { confirmButtonText: '前往登录', cancelButtonText: '取消', type: 'info' }
      )
    } catch { return }
    router.push('/login?redirect=' + encodeURIComponent(route.fullPath))
    return
  }
  try {
    submitting.value = true
    const res = await fetch(`${env.apiBase}/api/pay/order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + authState.token
      },
      body: JSON.stringify({ planId: planId.value, siteOrigin: window.location.origin })
    })
    const data = await res.json()
    if (!res.ok) {
      ElMessage.error(data.message || '下单失败，请稍后重试')
      return
    }
    /* pageExec 返回的是 HTML 表单字符串，必须渲染并自动提交，禁止 URL 跳转。
     * 新标签打开支付宝收银台：原页面保留并轮询查单，不依赖回跳也能闭环 */
    const container = document.createElement('div')
    container.innerHTML = data.paymentHtml
    container.style.cssText = 'display:none'
    document.body.appendChild(container)
    const form = container.querySelector('form')
    if (form) {
      form.target = '_blank'
      form.submit()
      cashierForm = form
      startPolling(data.outTradeNo)
    } else {
      ElMessage.error('支付表单异常，请稍后重试')
    }
  } catch (e) {
    ElMessage.error('网络异常，请稍后重试')
  } finally {
    submitting.value = false
  }
}

/* ===== 支付结果轮询（原页面确认，配合收银台同步回跳双保险） ===== */
const payState = ref('idle') // idle | waiting | paid | timeout
let pollTimer = null
let pollDeadline = 0
let cashierForm = null

function stopPolling() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
}

function startPolling(outTradeNo) {
  stopPolling()
  payState.value = 'waiting'
  pollDeadline = Date.now() + 10 * 60 * 1000
  pollTimer = setInterval(async () => {
    try {
      const res = await fetch(`${env.apiBase}/api/pay/orders/${encodeURIComponent(outTradeNo)}`)
      const data = await res.json()
      if (data.status === 'PAID') {
        stopPolling()
        payState.value = 'paid'
        /* 支付回调可能晚于轮询命中：再刷一次会话拿最新权限 */
        if (authState.token) refreshMe().catch(() => {})
        return
      }
      if (data.status === 'CLOSED') {
        stopPolling()
        payState.value = 'idle'
        ElMessage.info('订单已关闭，如需购买请重新下单')
        return
      }
    } catch { /* 网络抖动继续轮询 */ }
    if (Date.now() > pollDeadline) { stopPolling(); payState.value = 'timeout' }
  }, 3000)
}

function reopenCashier() {
  if (cashierForm) cashierForm.submit()
  else router.push('/pricing')
}

onUnmounted(stopPolling)
</script>

<template>
  <main class="pay-page">
    <section class="pay-card" aria-label="订单支付">
      <header class="pay-header">
        <h1>订单支付</h1>
      </header>

      <article class="order-info">
        <h2>订单信息</h2>
        <dl class="order-rows">
          <div class="order-row">
            <dt>商品名称</dt>
            <dd>{{ plan.name }}</dd>
          </div>
          <div class="order-row">
            <dt>商品描述</dt>
            <dd>{{ plan.desc }}</dd>
          </div>
          <div class="order-row order-amount">
            <dt>应付金额</dt>
            <dd><span class="currency">¥</span><span class="amount">{{ plan.price }}</span></dd>
          </div>
        </dl>
      </article>

      <article class="pay-methods">
        <h2>支付方式</h2>
        <label class="pay-method" :class="{ active: payMethod === 'alipay' }">
          <input type="radio" value="alipay" v-model="payMethod" name="pay-method" />
          <span class="method-icon alipay-icon">支</span>
          <span class="method-name">支付宝</span>
          <span class="method-tip">推荐使用，支付后自动开通权限</span>
        </label>
        <label class="pay-method disabled">
          <input type="radio" value="wechat" disabled name="pay-method" />
          <span class="method-icon wechat-icon">微</span>
          <span class="method-name">微信支付</span>
          <span class="method-tip">即将开放</span>
        </label>
      </article>

      <footer class="pay-actions">
        <el-checkbox v-model="agreed">已阅读并同意<a href="javascript:void(0)" @click.stop>《服务协议》</a></el-checkbox>
        <div class="action-buttons">
          <el-button @click="backToPricing">返回</el-button>
          <el-button type="primary" class="pay-button" :loading="submitting" @click="submitPay">
            立即支付 ¥{{ plan.price }}
          </el-button>
        </div>
      </footer>

      <section v-if="payState !== 'idle'" class="pay-status" :class="payState">
        <template v-if="payState === 'waiting'">
          <p>已在新窗口打开支付宝收银台，完成支付后本页会自动确认结果。</p>
          <div class="action-buttons">
            <el-button size="small" @click="reopenCashier">重新打开支付页</el-button>
            <el-button size="small" @click="backToPricing">返回定价页</el-button>
          </div>
        </template>
        <template v-else-if="payState === 'paid'">
          <p class="status-paid">支付成功，打印权限已开通。</p>
          <div class="action-buttons">
            <el-button size="small" type="primary" @click="router.push('/print')">去排版打印</el-button>
            <el-button size="small" @click="router.push('/account')">查看用户中心</el-button>
          </div>
        </template>
        <template v-else>
          <p>确认超时：若已完成支付，请前往用户中心查看权限；未支付可重新打开支付页。</p>
          <div class="action-buttons">
            <el-button size="small" @click="reopenCashier">重新打开支付页</el-button>
            <el-button size="small" type="primary" @click="router.push('/account')">前往用户中心</el-button>
          </div>
        </template>
      </section>
    </section>
  </main>
</template>

<style scoped>
.pay-page {
  max-width: 640px;
  margin: 0 auto;
  padding: var(--space-8) var(--space-6) var(--space-8);
}

.pay-card {
  background: var(--color-surface-glass);
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  padding: var(--space-8);
}

.pay-header h1 {
  font-size: 24px;
  font-weight: 600;
  color: #111827;
  margin: 0 0 var(--space-6);
}

.pay-card h2 {
  font-size: 16px;
  font-weight: 600;
  color: #111827;
  margin: 0 0 var(--space-4);
}

.order-info {
  margin-bottom: var(--space-8);
}

.order-rows {
  margin: 0;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  overflow: hidden;
}

.order-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: var(--space-3) var(--space-4);
}

.order-row + .order-row {
  border-top: 1px solid #e5e7eb;
}

.order-row dt {
  font-size: 14px;
  color: #6b7280;
}

.order-row dd {
  margin: 0;
  font-size: 14px;
  color: #111827;
}

.order-amount dd {
  color: #c0392b;
}

.order-amount .currency {
  font-size: 14px;
}

.order-amount .amount {
  font-size: 24px;
  font-weight: 600;
}

.pay-methods {
  margin-bottom: var(--space-8);
}

.pay-method {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  border: 1px solid #d1d5db;
  border-radius: 6px;
  padding: var(--space-3) var(--space-4);
  margin-bottom: var(--space-3);
  cursor: pointer;
}

.pay-method.active {
  border-color: var(--color-primary, #4a8b6f);
  background: #f0f7f4;
}

.pay-method.disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.method-icon {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  flex-shrink: 0;
}

.alipay-icon {
  background: #1677ff;
}

.wechat-icon {
  background: #07c160;
}

.method-name {
  font-size: 14px;
  color: #111827;
  font-weight: 600;
}

.method-tip {
  font-size: 12px;
  color: #9ca3af;
  margin-left: auto;
}

.pay-actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.pay-actions :deep(.el-checkbox__label) {
  font-size: 13px;
  color: #6b7280;
}

.pay-actions :deep(.el-checkbox__label a) {
  color: var(--color-primary, #4a8b6f);
}

.action-buttons {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-3);
}

.pay-button {
  min-width: 200px;
}

.pay-status {
  margin-top: var(--space-6);
  border: 1px solid var(--color-border, #e5e7eb);
  border-radius: 8px;
  background: #f8f9fa;
  padding: var(--space-4) var(--space-5);
  font-size: 14px;
  color: #374151;
}

.pay-status p {
  margin: 0 0 var(--space-3);
}

.pay-status .action-buttons {
  justify-content: flex-end;
}

.pay-status .status-paid {
  color: #16a34a;
  font-weight: 600;
}
</style>
