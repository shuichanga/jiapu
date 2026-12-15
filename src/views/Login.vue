<script setup>
/* /login 直链兼容触发器：书签/外部链接/路由守卫拦截访问 /login?redirect=xxx 时，
 * 原地弹出全局登录灯箱并回到首页（redirect 记入灯箱，登录成功后由 LoginDialog 回跳）。
 * 注意：不能在这里直接 replace(redirect)——目标可能是受保护页，未登录时会被守卫再次拦回 /login，
 * 形成循环。统一回首页，等登录成功后携带 redirect 再进入目标页。 */
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useStore } from '../utils/store'

const route = useRoute()
const router = useRouter()
const { actions } = useStore()

onMounted(() => {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
  actions.openLoginDialog(redirect)
  router.replace('/')
})
</script>

<template>
  <main class="login-redirect-page" aria-hidden="true"></main>
</template>

<style scoped>
.login-redirect-page {
  min-height: 40vh;
}
</style>
