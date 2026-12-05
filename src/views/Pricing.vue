<script setup>
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Check } from '@element-plus/icons-vue'
import { siteConfig, env } from '../utils/siteConfig'

const router = useRouter()

/* 套餐数据：优先拉服务端生效价（/api/pay/plans，后台改价即时反映），
 * 服务端不可用时回退本地默认价。features 为本地文案，服务端只下发价格/名称/描述。 */
const fallbackPlans = [
  {
    id: 'single',
    name: '单次打印授权',
    price: '9.90',
    desc: '一次族谱排版任务的打印与 PDF 导出权限',
    features: ['四种排版体例 · 两种图谱', 'A4 / 大16开 / 正16开纸型', '单页平装 / 筒子页线装', '浏览器打印导出 PDF']
  },
  {
    id: 'count',
    name: '打印次数包',
    price: '9.90',
    desc: '不限期，每次打印/导出扣一次',
    count: 10,
    features: ['10 次打印 / PDF 导出', '不限期使用', '全部体例与纸型支持']
  },
  {
    id: 'month',
    name: '月度会员',
    price: '12.90',
    desc: '30 天内不限次排版打印',
    features: ['30 天不限次打印导出', '单次授权全部功能', '适合短期修谱']
  },
  {
    id: 'year',
    name: '年度会员',
    price: '29.90',
    desc: '一年内不限次排版打印，适合多卷编修',
    features: ['月度会员全部功能', '一年内不限次打印导出', '新功能优先体验'],
    recommended: true
  },
  {
    id: 'forever',
    name: '永久授权',
    price: '99.00',
    desc: '一次购买，永久使用全部打印功能',
    features: ['年度会员全部功能', '永久有效', '专属客服支持']
  }
]
const plans = ref(fallbackPlans)

onMounted(async () => {
  if (!env.apiBase) return
  try {
    const res = await fetch(env.apiBase + '/api/pay/plans')
    if (!res.ok) return
    const data = await res.json()
    if (!Array.isArray(data.plans)) return
    const byId = Object.fromEntries(data.plans.map(p => [p.id, p]))
    plans.value = fallbackPlans.map(p => {
      const s = byId[p.id]
      if (!s) return p
      return { ...p, name: s.name || p.name, price: s.price, desc: s.desc || p.desc, count: s.count != null ? s.count : p.count }
    })
  } catch { /* 服务端不可用回退默认价 */ }
})

/* 次数包的特性文案随生效次数变化 */
function featuresFor(plan) {
  if (plan.id === 'count') return [`${plan.count} 次打印 / PDF 导出`, '不限期使用', '全部体例与纸型支持']
  return plan.features
}

const hint = computed(() => siteConfig.pay.hint)

function goPay(plan) {
  router.push({ path: '/pay', query: { plan: plan.id } })
}
</script>

<template>
  <main class="pricing-page">
    <header class="pricing-header">
      <h1>族谱打印服务</h1>
      <p class="pricing-sub">专业排版引擎 · 四种体例 · 两种图谱 · 浏览器直接打印导出 PDF</p>
      <p v-if="hint" class="pricing-hint">{{ hint }}</p>
    </header>

    <section class="plan-grid" aria-label="服务套餐">
      <article
        v-for="plan in plans"
        :key="plan.id"
        class="plan-card"
        :class="{ recommended: plan.recommended }"
      >
        <span v-if="plan.recommended" class="plan-badge">推荐</span>
        <h2>{{ plan.name }}</h2>
        <p class="plan-price"><span class="currency">¥</span><span class="amount">{{ plan.price }}</span></p>
        <p class="plan-desc">{{ plan.desc }}</p>
        <ul class="plan-features">
          <li v-for="f in featuresFor(plan)" :key="f">
            <el-icon><Check /></el-icon>
            <span>{{ f }}</span>
          </li>
        </ul>
        <el-button type="primary" class="plan-buy" @click="goPay(plan)">立即购买</el-button>
      </article>
    </section>

    <section class="service-note">
      <h3>服务说明</h3>
      <p>购买后登录即可使用族谱排版打印功能，支付成功自动开通对应权限。支持四种排版体例、两种图谱版式，可选 A4 / 大16开 / 正16开三种纸型与单页平装、筒子页线装两种装订方式。打印通过浏览器完成，可选择"另存为 PDF"导出文件。如有疑问请联系站长。</p>
    </section>
  </main>
</template>

<style scoped>
.pricing-page {
  max-width: 1100px;
  margin: 0 auto;
  padding: var(--space-10) var(--space-6) var(--space-12);
}

.pricing-header {
  text-align: center;
  margin-bottom: var(--space-10);
}

.pricing-header h1 {
  font-size: 32px;
  font-weight: 600;
  color: #111827;
  margin: 0 0 var(--space-3);
}

.pricing-sub {
  font-size: 16px;
  color: #6b7280;
  margin: 0;
}

.pricing-hint {
  margin: var(--space-4) auto 0;
  padding: var(--space-2) var(--space-4);
  display: inline-block;
  background: #f0f7f4;
  color: #508674;
  border-radius: 6px;
  font-size: 14px;
}

.plan-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-6);
}

.plan-card {
  position: relative;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: var(--space-6);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  display: flex;
  flex-direction: column;
}

.plan-card.recommended {
  border-color: var(--color-primary, #4a8b6f);
}

.plan-badge {
  position: absolute;
  top: calc(-1 * var(--space-3));
  right: var(--space-6);
  background: var(--color-primary, #4a8b6f);
  color: #ffffff;
  font-size: 12px;
  padding: var(--space-1) var(--space-3);
  border-radius: 6px;
}

.plan-card h2 {
  font-size: 20px;
  font-weight: 600;
  color: #111827;
  margin: 0 0 var(--space-3);
}

.plan-price {
  margin: 0 0 var(--space-2);
  color: #111827;
}

.plan-price .currency {
  font-size: 16px;
  vertical-align: top;
}

.plan-price .amount {
  font-size: 32px;
  font-weight: 600;
}

.plan-desc {
  font-size: 14px;
  color: #6b7280;
  margin: 0 0 var(--space-5);
}

.plan-features {
  list-style: none;
  padding: 0;
  margin: 0 0 var(--space-6);
  flex: 1;
}

.plan-features li {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: 14px;
  color: #374151;
  padding: var(--space-1) 0;
}

.plan-features .el-icon {
  color: var(--color-primary, #4a8b6f);
}

.plan-buy {
  width: 100%;
}

.service-note {
  margin-top: var(--space-10);
  background: #f8f9fa;
  border-radius: 8px;
  padding: var(--space-6);
}

.service-note h3 {
  font-size: 16px;
  font-weight: 600;
  color: #111827;
  margin: 0 0 var(--space-3);
}

.service-note p {
  font-size: 14px;
  line-height: 1.5;
  color: #6b7280;
  margin: 0;
}

@media (max-width: 768px) {
  .plan-grid {
    grid-template-columns: 1fr;
  }
}
</style>
