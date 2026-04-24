import { reactive, readonly } from 'vue'

// 全局状态
const state = reactive({
  dbLoaded: false,
  selectedPerson: null
})

// 状态管理方法
const actions = {
  setDbLoaded(loaded) {
    state.dbLoaded = loaded
  },
  setSelectedPerson(person) {
    state.selectedPerson = person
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