<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { authState, logout, refreshMe, hasPrintPerm, updateProfile, changePassword } from '../utils/auth'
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

const displayName = computed(() => authState.nickname || authState.username || '未登录')
/* 头像：有真实头像显示图片，否则取用户名首字 */
const avatarChar = computed(() => (authState.username || '客').charAt(0))

async function handleLogout() {
  await logout()
  ElMessage.success('已退出登录')
  router.push('/')
}

/* ===== 头像上传：本地 canvas 居中裁方压缩到 192px JPEG（≈15-40KB，远小于服务端 60KB 限制） ===== */
const avatarInputRef = ref(null)
const uploadingAvatar = ref(false)

function pickAvatar() {
  if (uploadingAvatar.value) return
  avatarInputRef.value?.click()
}

function fileToAvatarDataUrl(file) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      const side = Math.min(img.width, img.height)
      const canvas = document.createElement('canvas')
      canvas.width = 192
      canvas.height = 192
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 192, 192)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读取失败')) }
    img.src = url
  })
}

async function handleAvatarChange(e) {
  const file = e.target.files && e.target.files[0]
  e.target.value = ''
  if (!file) return
  if (!/^image\//.test(file.type)) return ElMessage.warning('请选择图片文件')
  if (file.size > 8 * 1024 * 1024) return ElMessage.warning('图片过大，请选择 8MB 以内的图片')
  uploadingAvatar.value = true
  try {
    const avatar = await fileToAvatarDataUrl(file)
    const r = await updateProfile({ avatar })
    if (r.ok) ElMessage.success('头像已更新')
    else ElMessage.error(r.message || '头像更新失败')
  } catch (err) {
    ElMessage.error(err.message || '头像处理失败')
  } finally {
    uploadingAvatar.value = false
  }
}

/* ===== 昵称修改（inline 编辑） ===== */
const editingNick = ref(false)
const nickInput = ref('')
const savingNick = ref(false)

function startEditNick() {
  nickInput.value = authState.nickname || ''
  editingNick.value = true
}

function cancelEditNick() {
  editingNick.value = false
}

async function saveNick() {
  const n = nickInput.value.trim()
  if (n.length > 24) return ElMessage.warning('昵称最多 24 个字符')
  savingNick.value = true
  try {
    const r = await updateProfile({ nickname: n })
    if (r.ok) {
      ElMessage.success(n ? '昵称已更新' : '昵称已清除')
      editingNick.value = false
    } else {
      ElMessage.error(r.message || '昵称更新失败')
    }
  } finally {
    savingNick.value = false
  }
}

/* ===== 修改密码：成功后服务端作废全部会话，本地登出并引导重新登录 ===== */
const pwdFormRef = ref(null)
const pwdSaving = ref(false)
const pwdForm = ref({ oldPassword: '', newPassword: '', confirm: '' })
const pwdRules = {
  oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, max: 128, message: '密码 6-128 位', trigger: 'blur' }
  ],
  confirm: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (value !== pwdForm.value.newPassword) callback(new Error('两次输入的新密码不一致'))
        else if (pwdForm.value.newPassword === pwdForm.value.oldPassword) callback(new Error('新密码不能与原密码相同'))
        else callback()
      },
      trigger: 'blur'
    }
  ]
}

async function submitPwd() {
  const valid = await pwdFormRef.value.validate().catch(() => false)
  if (!valid) return
  pwdSaving.value = true
  try {
    const r = await changePassword(pwdForm.value.oldPassword, pwdForm.value.newPassword)
    if (r.ok) {
      ElMessage.success('密码已修改，请重新登录')
      await logout()
      router.push('/login')
    } else {
      ElMessage.error(r.message || '密码修改失败')
    }
  } finally {
    pwdSaving.value = false
  }
}
</script>

<template>
  <main class="account-page">
    <section class="account-card" aria-label="用户中心">
      <header class="account-header">
        <div class="avatar-wrap" :title="authState.avatar ? '更换头像' : '上传头像'">
          <img v-if="authState.avatar" :src="authState.avatar" class="account-avatar-img" alt="头像" />
          <div v-else class="account-avatar" aria-hidden="true">{{ avatarChar }}</div>
          <button
            type="button"
            class="avatar-mask"
            :disabled="uploadingAvatar"
            aria-label="更换头像"
            @click="pickAvatar"
          >{{ uploadingAvatar ? '上传中' : '更换' }}</button>
          <input
            ref="avatarInputRef"
            type="file"
            accept="image/*"
            style="display: none"
            @change="handleAvatarChange"
          />
        </div>
        <h1>用户中心</h1>
        <p class="account-name">
          {{ displayName }}
          <button
            v-if="authState.token && !editingNick"
            type="button"
            class="nick-edit-btn"
            aria-label="修改昵称"
            @click="startEditNick"
          >修改昵称</button>
        </p>
        <div v-if="editingNick" class="nick-edit-row">
          <el-input
            v-model="nickInput"
            size="small"
            maxlength="24"
            placeholder="昵称最多 24 个字符，留空清除"
            style="width: 200px"
            @keyup.enter="saveNick"
          />
          <el-button size="small" type="primary" :loading="savingNick" @click="saveNick">保存</el-button>
          <el-button size="small" @click="cancelEditNick">取消</el-button>
        </div>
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
              <dt>昵称</dt>
              <dd>{{ authState.nickname || '未设置' }}</dd>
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

        <article class="perm-card">
          <h2>修改密码</h2>
          <el-form
            ref="pwdFormRef"
            :model="pwdForm"
            :rules="pwdRules"
            label-width="88px"
            class="pwd-form"
            @submit.prevent
          >
            <el-form-item label="原密码" prop="oldPassword">
              <el-input v-model="pwdForm.oldPassword" type="password" show-password autocomplete="current-password" />
            </el-form-item>
            <el-form-item label="新密码" prop="newPassword">
              <el-input v-model="pwdForm.newPassword" type="password" show-password autocomplete="new-password" placeholder="6-128 位" />
            </el-form-item>
            <el-form-item label="确认密码" prop="confirm">
              <el-input v-model="pwdForm.confirm" type="password" show-password autocomplete="new-password" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="pwdSaving" @click="submitPwd">修改密码</el-button>
            </el-form-item>
          </el-form>
          <p class="pwd-tip">修改成功后所有设备将退出登录，需重新登录。</p>
        </article>

        <footer class="account-actions">
          <el-button v-if="!hasPrintPerm()" type="primary" @click="router.push('/pricing')">开通打印服务</el-button>
          <el-button v-else type="primary" @click="router.push('/print')">去排版打印</el-button>
          <el-button v-if="authState.perm.sync" @click="router.push('/management')">族谱管理</el-button>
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
  background: var(--color-surface-glass);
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

.avatar-wrap {
  position: relative;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  overflow: hidden;
  margin-bottom: var(--space-3);
}

.account-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #ffffff;
  font-size: 20px;
  font-weight: 600;
}

.account-avatar-img {
  display: block;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
}

.avatar-mask {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 20px;
  border: none;
  background: rgba(17, 24, 39, 0.6);
  color: #ffffff;
  font-size: 12px;
  line-height: 20px;
  padding: 0;
  cursor: pointer;
}

.avatar-mask:hover {
  background: rgba(17, 24, 39, 0.75);
}

.avatar-mask:disabled {
  cursor: default;
  opacity: 0.7;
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
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.nick-edit-btn {
  border: none;
  background: none;
  font-size: 12px;
  color: var(--color-primary);
  cursor: pointer;
  padding: 0;
}

.nick-edit-btn:hover {
  text-decoration: underline;
}

.nick-edit-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: calc(-1 * var(--space-4)) 0 var(--space-6);
}

.account-card h2 {
  font-size: 16px;
  font-weight: 600;
  color: #111827;
  margin: 0 0 var(--space-4);
}

.perm-card {
  margin-bottom: var(--space-6);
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
  color: var(--color-primary);
  font-weight: 600;
}

.pwd-form {
  max-width: 360px;
}

.pwd-tip {
  font-size: 12px;
  color: #9ca3af;
  margin: 0;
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
