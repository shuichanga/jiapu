<script setup>
/* /login 直链兼容触发器：书签/外部链接访问 /login?redirect=xxx 时，
 * 原地弹出全局登录灯箱并回到来源页（redirect 有值）或首页。
 * 站内登录入口已改为原地弹出灯箱（App.vue 顶栏 / PrintExport 拦截）。 */
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useStore } from '../utils/store'

const route = useRoute()
const router = useRouter()
const { actions } = useStore()

onMounted(() => {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
  actions.openLoginDialog(redirect)
  router.replace(redirect || '/')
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
