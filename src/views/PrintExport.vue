<template>
  <div class="print-page">
    <header class="page-header">
      <div class="header-left">
        <button class="back-btn" @click="$router.push('/')">
          ← 返回首页
        </button>
        <span class="header-title">输出设置</span>
      </div>
      <div class="header-right">
        <span class="current-style">{{ currentStyleLabel }}</span>
        <span class="page-info">共 {{ totalPages }} 页</span>
      </div>
    </header>

    <main class="page-main">
      <aside class="settings-panel">
        <section class="setting-section">
          <h4>起始代数</h4>
          <select v-model="startGeneration" class="form-select">
            <option v-for="gen in generationOptions" :key="gen" :value="gen">
              第{{ gen }}代
            </option>
          </select>
        </section>

        <section class="setting-section">
          <h4>代数范围</h4>
          <select v-model="generationRange" class="form-select">
            <option value="all">全部</option>
            <option value="1">1代</option>
            <option value="2">2代</option>
            <option value="3">3代</option>
            <option value="5">5代</option>
            <option value="10">10代</option>
          </select>
        </section>

        <section class="setting-section">
          <h4>排版模式</h4>
          <div class="style-options">
            <label 
              v-for="style in styleOptions" 
              :key="style.value"
              :class="['style-option', { active: selectedStyle === style.value }]"
            >
              <input 
                type="radio" 
                :value="style.value" 
                v-model="selectedStyle"
                @change="handleStyleChange"
              >
              <div class="option-content">
                <div class="option-icon">{{ style.icon }}</div>
                <div class="option-text">
                  <strong>{{ style.label }}</strong>
                  <small>{{ style.desc }}</small>
                </div>
              </div>
            </label>
          </div>
        </section>

        <section class="setting-section">
          <h4>纸张大小</h4>
          <select v-model="paperSize" class="form-select">
            <option value="A4">A4 (210mm × 297mm)</option>
            <option value="A3">A3 (297mm × 420mm)</option>
            <option value="LETTER">Letter (216mm × 279mm)</option>
          </select>
        </section>

        <div class="action-buttons">
          <button class="btn btn-primary" @click="handlePreview">
            预览
          </button>
          <button class="btn btn-secondary" @click="handleExportPDF">
            导出PDF
          </button>
          <button class="btn btn-secondary" @click="handleExportWord">
            导出Word
          </button>
          <button class="btn btn-secondary" @click="handleExportImage">
            导出图片
          </button>
        </div>
      </aside>

      <section class="preview-area">
        <div ref="previewContainer" class="preview-container" :class="paperSize.toLowerCase()">
          <component 
            :is="currentLayoutComponent"
            ref="layoutRef"
            :tree-data="filteredTreeData"
            :paper-size="paperSize"
            :start-generation="startGeneration"
            :generation-range="generationRange"
          />
        </div>
        
        <div class="preview-controls">
          <button
            class="control-btn"
            @click="prevPage"
            :disabled="currentPage <= 1"
          >‹</button>
          <span>{{ currentPage }} / {{ totalPages }}</span>
          <button
            class="control-btn"
            @click="nextPage"
            :disabled="currentPage >= totalPages"
          >›</button>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, inject, markRaw } from 'vue'
import { ElMessage } from 'element-plus'
import { GenealogyDB } from '../utils/db'
import SuStyleLayout from '../components/print/SuStyleLayout.vue'
import OuStyleLayout from '../components/print/OuStyleLayout.vue'
import ModernStyleLayout from '../components/print/ModernStyleLayout.vue'

const { state } = inject('store')

const startGeneration = ref(1)
const generationRange = ref('all')
const selectedStyle = ref('modern')
const paperSize = ref('A4')
const currentPage = ref(1)
const totalPages = ref(1)
const previewContainer = ref(null)
const layoutRef = ref(null)

const styleOptions = [
  {
    value: 'su',
    label: '苏式图谱',
    desc: '传统横排格式',
    icon: '📜'
  },
  {
    value: 'ou',
    label: '欧式图谱',
    desc: '宝塔竖排格式',
    icon: '🏛️'
  },
  {
    value: 'modern',
    label: '现代版式',
    desc: '卡片式展示',
    icon: '📋'
  }
]

const currentStyleLabel = computed(() => {
  return styleOptions.find(s => s.value === selectedStyle.value)?.label || ''
})

const currentLayoutComponent = computed(() => {
  const components = {
    su: markRaw(SuStyleLayout),
    ou: markRaw(OuStyleLayout),
    modern: markRaw(ModernStyleLayout)
  }
  return components[selectedStyle.value]
})

const treeData = computed(() => {
  if (!state.dbLoaded) return []
  return GenealogyDB.getTreeData()
})

const maxGeneration = computed(() => {
  if (!treeData.value || treeData.value.length === 0) return 1
  
  const getMaxGen = (nodes) => {
    let max = 0
    nodes.forEach(node => {
      max = Math.max(max, node.generation || 1)
      if (node.children && node.children.length > 0) {
        max = Math.max(max, getMaxGen(node.children))
      }
    })
    return max
  }
  
  return getMaxGen(treeData.value)
})

const generationOptions = computed(() => {
  const options = []
  for (let i = 1; i <= maxGeneration.value; i++) {
    options.push(i)
  }
  return options
})

const filteredTreeData = computed(() => {
  if (!treeData.value || treeData.value.length === 0) return []
  
  const filterByGeneration = (nodes, startGen, range) => {
    return nodes
      .filter(node => (node.generation || 1) >= startGen)
      .map(node => {
        const newNode = { ...node }
        const endGen = range === 'all' ? Infinity : startGen + parseInt(range) - 1
        
        if ((node.generation || 1) <= endGen && node.children) {
          newNode.children = filterByGeneration(node.children, startGen, range)
        } else {
          newNode.children = []
        }
        
        return newNode
      })
      .filter(node => (node.generation || 1) <= (generationRange.value === 'all' ? Infinity : startGeneration.value + parseInt(generationRange.value) - 1))
  }
  
  return filterByGeneration(treeData.value, startGeneration.value, generationRange.value)
})

const handleStyleChange = () => {
  currentPage.value = 1
}

const handlePreview = () => {
  ElMessage.success('预览已更新')
}

const handleExportPDF = async () => {
  try {
    ElMessage.info('正在生成PDF...')
    
    const html2canvas = (await import('html2canvas')).default
    const { jsPDF } = await import('jspdf')
    
    const element = previewContainer.value
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false
    })
    
    const imgData = canvas.toDataURL('image/png')
    
    const pdf = new jsPDF({
      orientation: paperSize.value === 'A3' ? 'landscape' : 'portrait',
      unit: 'mm',
      format: paperSize.value.toLowerCase()
    })
    
    const pdfWidth = pdf.internal.pageSize.getWidth()
    const pdfHeight = pdf.internal.pageSize.getHeight()
    const imgWidth = canvas.width
    const imgHeight = canvas.height
    const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight)
    const imgX = (pdfWidth - imgWidth * ratio) / 2
    const imgY = (pdfHeight - imgHeight * ratio) / 2
    
    pdf.addImage(imgData, 'PNG', imgX, imgY, imgWidth * ratio, imgHeight * ratio)
    pdf.save(`族谱_${currentStyleLabel.value}_${Date.now()}.pdf`)
    
    ElMessage.success('PDF导出成功')
  } catch (error) {
    console.error('PDF导出失败:', error)
    ElMessage.error('PDF导出失败: ' + error.message)
  }
}

const handleExportWord = async () => {
  try {
    ElMessage.info('正在生成Word文档...')
    
    const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } = await import('docx')
    const { saveAs } = await import('file-saver')
    
    const generateContent = (nodes, level = 0) => {
      const paragraphs = []
      
      nodes.forEach((node, index) => {
        const headingLevel = level === 0 ? HeadingLevel.HEADING_1 :
                            level === 1 ? HeadingLevel.HEADING_2 :
                            level === 2 ? HeadingLevel.HEADING_3 : HeadingLevel.HEADING_4
        
        paragraphs.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `${node.name}${node.gender === 'M' ? '(男)' : '(女)'}`,
                bold: true,
                size: 28 - level * 2
              }),
              new TextRun({
                text: `  第${node.generation || '?'}代`,
                size: 24 - level * 2
              })
            ],
            heading: headingLevel,
            spacing: { after: 200 }
          })
        )
        
        if (node.birth_date || node.death_date) {
          paragraphs.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `生卒：${node.birth_date || '?'} - ${node.death_date || '?'}`,
                  size: 22
                })
              ],
              spacing: { after: 100 }
            })
          )
        }
        
        if (node.bio) {
          paragraphs.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `简介：${node.bio}`,
                  size: 22
                })
              ],
              spacing: { after: 200 }
            })
          )
        }
        
        if (node.spouses && node.spouses.length > 0) {
          node.spouses.forEach(spouse => {
            paragraphs.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: `配偶：${spouse.name}`,
                    italics: true,
                    size: 22
                  })
                ],
                spacing: { after: 100 }
              })
            )
          })
        }
        
        if (node.children && node.children.length > 0) {
          paragraphs.push(...generateContent(node.children, level + 1))
        }
      })
      
      return paragraphs
    }
    
    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: `${currentStyleLabel.value} - 家族族谱`,
                bold: true,
                size: 36
              })
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 400 }
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `起始代数：第${startGeneration.value}代 | 代数范围：${generationRange.value === 'all' ? '全部' : generationRange.value + '代'}`,
                size: 24
              })
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 400 }
          }),
          ...generateContent(filteredTreeData.value)
        ]
      }]
    })
    
    const blob = await Packer.toBlob(doc)
    saveAs(blob, `族谱_${currentStyleLabel.value}_${Date.now()}.docx`)
    
    ElMessage.success('Word文档导出成功')
  } catch (error) {
    console.error('Word导出失败:', error)
    ElMessage.error('Word导出失败: ' + error.message)
  }
}

const handleExportImage = async () => {
  try {
    ElMessage.info('正在生成图片...')
    
    const html2canvas = (await import('html2canvas')).default
    
    const element = previewContainer.value
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false
    })
    
    const link = document.createElement('a')
    link.download = `族谱_${currentStyleLabel.value}_${Date.now()}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
    
    ElMessage.success('图片导出成功')
  } catch (error) {
    console.error('图片导出失败:', error)
    ElMessage.error('图片导出失败: ' + error.message)
  }
}

const prevPage = () => {
  if (currentPage.value > 1) {
    currentPage.value--
  }
}

const nextPage = () => {
  if (currentPage.value < totalPages.value) {
    currentPage.value++
  }
}
</script>

<style scoped>
.print-page {
  height: calc(100vh - 144px);
  display: flex;
  flex-direction: column;
  background: #f8f9fa;
  
}

.page-header {
  background: white;
  padding: var(--space-3) var(--space-6);
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.header-left {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.back-btn {
  background: none;
  border: none;
  color: #8b4513;
  font-size: 14px;
  cursor: pointer;
  text-decoration: none;
  font-weight: 500;
}

.back-btn:hover {
  color: #654321;
}

.header-title {
  font-size: var(--text-lg);
  font-weight: 600;
  color: #111827;
}

.header-right {
  display: flex;
  gap: var(--space-6);
  color: #6b7280;
  font-size: 14px;
}

.current-style {
  color: #8b4513;
  font-weight: 500;
}

.page-main {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.settings-panel {
  width: 280px;
  background: white;
  border-right: 1px solid #e5e7eb;
  padding: var(--space-4);
  overflow-y: auto;
  box-shadow: 1px 0 3px rgba(0, 0, 0, 0.05);
}

.setting-section {
  margin-bottom: var(--space-5);
}

.setting-section h4 {
  font-size: 14px;
  font-weight: 600;
  color: #111827;
  margin-bottom: var(--space-2);
}

.form-select {
  width: 100%;
  padding: var(--space-2);
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 14px;
  background: white;
  cursor: pointer;
}

.form-select:focus {
  outline: none;
  border-color: #8b4513;
}

.style-options {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.style-option {
  border: 1px solid #d1d5db;
  border-radius: 6px;
  padding: var(--space-3);
  cursor: pointer;
  transition: all 0.2s;
  background: white;
}

.style-option:hover {
  border-color: #8b4513;
  background: #fef9f3;
}

.style-option.active {
  border-color: #8b4513;
  background: #fdf5e6;
  box-shadow: 0 0 0 2px rgba(139, 69, 19, 0.1);
}

.style-option input[type="radio"] {
  display: none;
}

.option-content {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.option-icon {
  font-size: 24px;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f3f4f6;
  border-radius: 6px;
}

.option-text {
  display: flex;
  flex-direction: column;
}

.option-text strong {
  font-size: 14px;
  color: #111827;
  font-weight: 600;
}

.option-text small {
  font-size: 12px;
  color: #6b7280;
}

.action-buttons {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: var(--space-6);
}

.btn {
  padding: var(--space-3) var(--space-4);
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  text-align: center;
}

.btn-primary {
  background: #8b4513;
  color: white;
}

.btn-primary:hover {
  background: #654321;
}

.btn-secondary {
  background: white;
  color: #8b4513;
  border: 1px solid #8b4513;
}

.btn-secondary:hover {
  background: #fdf5e6;
}

.preview-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: var(--space-6);
  overflow: auto;
  background: #e5e7eb;
}

.preview-container {
  background: white;
  margin: 0 auto;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  border-radius: 4px;
  overflow: hidden;
  min-height: 600px;
}

.preview-container.a4 {
  width: 210mm;
  min-height: 297mm;
}

.preview-container.a3 {
  width: 297mm;
  min-height: 420mm;
}

.preview-container.letter {
  width: 216mm;
  min-height: 279mm;
}

.preview-controls {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: var(--space-4);
  margin-top: var(--space-4);
  padding: var(--space-3);
  background: white;
  border-radius: 6px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.control-btn {
  width: 32px;
  height: 32px;
  border: 1px solid #d1d5db;
  background: white;
  border-radius: 6px;
  cursor: pointer;
  font-size: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6b7280;
}

.control-btn:hover:not(:disabled) {
  background: #f9fafb;
  border-color: #8b4513;
  color: #8b4513;
}

.control-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
