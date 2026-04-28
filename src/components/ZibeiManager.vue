<template>
  <el-dialog
    v-model="dialogVisible"
    title="字辈管理"
    width="500px"
    :close-on-click-modal="false"
    @opened="handleOpened"
  >
    <div class="zibei-manager">
      <p class="hint-text">每行一个字辈，直接编辑后点击保存即可</p>
      <el-input
        v-model="zibeiText"
        type="textarea"
        :rows="12"
        placeholder="请输入字辈，每行一个"
        resize="vertical"
        class="zibei-textarea"
      />
    </div>
    <template #footer>
      <div class="dialog-footer">
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSave" :loading="saving">保存</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { GenealogyDB } from '../utils/db'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:modelValue', 'saved'])

const dialogVisible = ref(false)
const zibeiText = ref('')
const saving = ref(false)

watch(() => props.modelValue, (val) => {
  dialogVisible.value = val
})

watch(dialogVisible, (val) => {
  emit('update:modelValue', val)
})

const handleOpened = () => {
  loadZibeiText()
}

const loadZibeiText = () => {
  const list = GenealogyDB.getZibeiList()
  zibeiText.value = list.map(item => item.name).join('\n')
}

const handleSave = async () => {
  saving.value = true
  try {
    // 解析文本框内容
    const lines = zibeiText.value
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)

    // 获取现有字辈
    const existingList = GenealogyDB.getZibeiList()
    const existingMap = new Map()
    existingList.forEach(item => {
      existingMap.set(item.name, item.id)
    })

    // 删除不在新列表中的字辈
    const newNames = new Set(lines)
    existingList.forEach(item => {
      if (!newNames.has(item.name)) {
        GenealogyDB.deleteZibei(item.id)
      }
    })

    // 添加新字辈或更新顺序
    lines.forEach((name, index) => {
      const existingId = existingMap.get(name)
      if (existingId) {
        GenealogyDB.updateZibeiOrder(existingId, index + 1)
      } else {
        GenealogyDB.addZibei(name)
      }
    })

    await GenealogyDB.saveFile()
    ElMessage.success('保存成功')
    emit('saved')
    dialogVisible.value = false
  } catch (error) {
    console.error('保存失败:', error)
    ElMessage.error('保存失败')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.zibei-manager {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.hint-text {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-neutral-600);
}

.zibei-textarea {
  width: 100%;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}
</style>
