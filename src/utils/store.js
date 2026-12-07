import { reactive, readonly } from 'vue'

// 全局状态
const state = reactive({
  dbLoaded: false,
  selectedPerson: null,
  dbSource: 'none',      // 'none' | 'local' | 'online'
  readOnly: false,       // 私版在线库只读展示
  onlineError: '',       // 在线库加载失败提示（不阻塞本地功能）
  loginDialogOpen: false,
  loginDialogRedirect: '' // 登录成功后的跳转目标（空 = 留在原地）
})

// 状态管理方法
const actions = {
  setDbLoaded(loaded) {
    state.dbLoaded = loaded
  },
  setSelectedPerson(person) {
    state.selectedPerson = person
  },
  setDbSource(source) {
    state.dbSource = source
    state.readOnly = source === 'online'
  },
  setOnlineError(msg) {
    state.onlineError = msg || ''
  },
  openLoginDialog(redirect = '') {
    state.loginDialogRedirect = redirect || ''
    state.loginDialogOpen = true
  },
  closeLoginDialog() {
    state.loginDialogOpen = false
    state.loginDialogRedirect = ''
  }
}

// 导出只读状态和操作方法
export const useStore = () => {
  return {
    state: readonly(state),
    actions
  }
}

export default {
  state,
  actions
}
