<template>
  <div class="modern-style-layout">
    <header class="layout-header">
      <div class="header-decoration"></div>
      <h1 class="family-title">{{ familyName }} 族谱</h1>
      <p class="family-branch">{{ branchName }}</p>
      <p class="subtitle">现代版式 · 卡片展示</p>
    </header>
    
    <main class="tree-main">
      <section class="tree-section" v-for="(root, rootIndex) in treeData" :key="root.id">
        <article 
          :class="['person-card', 'root-card', `gender-${root.gender}`]"
          :id="'person-' + root.id"
        >
          <div class="card-avatar">
            <span class="avatar-text">{{ getInitial(root.name) }}</span>
            <span class="generation-tag">始祖</span>
          </div>
          
          <div class="card-info">
            <h3 class="person-name">{{ root.name }}</h3>
            <div class="meta-info">
              <span class="meta-item">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="8" r="4"/>
                  <path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/>
                </svg>
                {{ root.gender === 'M' ? '男' : '女' }}
              </span>
              <span class="meta-item" v-if="root.birth_date || root.death_date">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="4" width="18" height="18" rx="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
                {{ formatLifespan(root) }}
              </span>
            </div>
            
            <p class="bio-text" v-if="root.bio">{{ truncateText(root.bio, 80) }}</p>
            
            <div class="spouses-list" v-if="root.spouses && root.spouses.length > 0">
              <span class="label">配偶：</span>
              <span 
                v-for="spouse in root.spouses" 
                :key="spouse.id"
                class="spouse-tag"
              >
                {{ spouse.name }}
              </span>
            </div>
          </div>
          
          <div class="card-actions">
            <button class="action-btn expand-btn" @click="toggleExpand(root.id)">
              {{ expandedNodes.has(root.id) ? '收起' : '展开' }}
            </button>
          </div>
        </article>
        
        <div class="children-container" v-if="root.children && root.children.length > 0">
          <div class="connector-line top"></div>
          
          <div class="children-grid">
            <div 
              v-for="(child, childIndex) in root.children" 
              :key="child.id"
              class="child-wrapper"
            >
              <div class="vertical-connector" v-if="childIndex > 0"></div>
              
              <article 
                :class="['person-card', 'child-card', `gender-${child.gender}`, { 'expanded': expandedNodes.has(child.id) }]"
                :id="'person-' + child.id"
              >
                <div class="card-avatar small">
                  <span class="avatar-text">{{ getInitial(child.name) }}</span>
                  <span class="generation-tag">第{{ child.generation }}代</span>
                </div>
                
                <div class="card-info">
                  <h4 class="person-name">{{ child.name }}</h4>
                  <div class="meta-info compact">
                    <span class="meta-item">
                      {{ child.gender === 'M' ? '♂' : '♀' }}
                    </span>
                    <span class="meta-item" v-if="child.birth_date">
                      {{ child.birth_date.split('-')[0] }}
                    </span>
                  </div>
                  
                  <p class="bio-text short" v-if="child.bio">{{ truncateText(child.bio, 50) }}</p>
                  
                  <div class="quick-stats">
                    <span class="stat" v-if="child.children && child.children.length > 0">
                      子{{ child.children.length }}人
                    </span>
                  </div>
                </div>
                
                <button 
                  class="action-btn mini" 
                  v-if="child.children && child.children.length > 0"
                  @click="toggleExpand(child.id)"
                >
                  {{ expandedNodes.has(child.id) ? '−' : '+' }}
                </button>
              </article>
              
              <div 
                class="grandchildren-container"
                v-if="expandedNodes.has(child.id) && child.children && child.children.length > 0"
              >
                <div class="nested-children">
                  <article 
                    v-for="grandchild in child.children" 
                    :key="grandchild.id"
                    :class="['person-card', 'grandchild-card', `gender-${grandchild.gender}`]"
                  >
                    <div class="card-avatar tiny">
                      <span class="avatar-text">{{ getInitial(grandchild.name) }}</span>
                    </div>
                    
                    <div class="card-info minimal">
                      <h5 class="person-name">{{ grandchild.name }}</h5>
                      <span class="gen-label">第{{ grandchild.generation }}代</span>
                      <span class="lifespan" v-if="grandchild.birth_date">
                        {{ grandchild.birth_date.split('-')[0] }}-
                        {{ grandchild.death_date ? grandchild.death_date.split('-')[0] : '' }}
                      </span>
                    </div>
                  </article>
                </div>
              </div>
            </div>
          </div>
          
          <div class="connector-line bottom"></div>
        </div>
      </section>
    </main>
    
    <footer class="layout-footer">
      <div class="footer-content">
        <div class="stats-grid">
          <div class="stat-box">
            <strong>{{ totalPersons }}</strong>
            <span>总人数</span>
          </div>
          <div class="stat-box">
            <strong>{{ totalGenerations }}</strong>
            <span>世代数</span>
          </div>
          <div class="stat-box">
            <strong>{{ maleCount }}</strong>
            <span>男性</span>
          </div>
          <div class="stat-box">
            <strong>{{ femaleCount }}</strong>
            <span>女性</span>
          </div>
        </div>
        
        <div class="footer-meta">
          <p>生成时间：{{ currentTime }}</p>
          <p>数据来源：家族族谱管理系统</p>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  treeData: {
    type: Array,
    default: () => []
  },
  paperSize: {
    type: String,
    default: 'A4'
  },
  startGeneration: {
    type: Number,
    default: 1
  },
  generationRange: {
    type: String,
    default: 'all'
  }
})

const familyName = ref('王氏')
const branchName = ref('王始祖 支系')
const expandedNodes = ref(new Set())

const toggleExpand = (nodeId) => {
  if (expandedNodes.value.has(nodeId)) {
    expandedNodes.value.delete(nodeId)
  } else {
    expandedNodes.value.add(nodeId)
  }
}

const getInitial = (name) => {
  if (!name) return '?'
  return name.charAt(0).toUpperCase()
}

const formatLifespan = (person) => {
  const birth = person.birth_date ? person.birth_date.split('T')[0] : '?'
  const death = person.death_date ? person.death_date.split('T')[0] : ''
  
  if (birth === '?' && !death) return '生卒不详'
  if (death) return `${birth} - ${death}`
  return `生于 ${birth}`
}

const truncateText = (text, maxLength) => {
  if (!text) return ''
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength) + '...'
}

const countPersons = (nodes) => {
  let count = 0
  let males = 0
  let females = 0
  let maxGen = 0
  
  const traverse = (nodeList) => {
    nodeList.forEach(node => {
      count++
      if (node.gender === 'M') males++
      else females++
      
      maxGen = Math.max(maxGen, node.generation || 1)
      
      if (node.children && node.children.length > 0) {
        traverse(node.children)
      }
    })
  }
  
  traverse(nodes)
  
  return { count, males, females, maxGen }
}

const stats = computed(() => {
  if (!props.treeData || props.treeData.length === 0) {
    return { count: 0, males: 0, females: 0, maxGen: 0 }
  }
  return countPersons(props.treeData)
})

const totalPersons = computed(() => stats.value.count)
const maleCount = computed(() => stats.value.males)
const femaleCount = computed(() => stats.value.females)
const totalGenerations = computed(() => stats.value.maxGen)

const currentTime = computed(() => {
  return new Date().toLocaleString('zh-CN')
})
</script>

<style scoped>
.modern-style-layout {
  padding: var(--space-8);
  background: #ffffff;
  min-height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", sans-serif;
  color: #111827;
}

.layout-header {
  text-align: center;
  margin-bottom: var(--space-10);
  position: relative;
}

.header-decoration {
  width: 120px;
  height: 4px;
  background: linear-gradient(to right, transparent, #8b4513, transparent);
  margin: 0 auto var(--space-6);
  border-radius: 2px;
}

.family-title {
  font-size: 36px;
  font-weight: 700;
  color: #111827;
  margin: 0 0 var(--space-2) 0;
  letter-spacing: 4px;
}

.family-branch {
  font-size: 18px;
  color: #8b4513;
  margin: 0 0 var(--space-2) 0;
  font-weight: 500;
}

.subtitle {
  font-size: 14px;
  color: #9ca3af;
  margin: 0;
  letter-spacing: 2px;
}

.tree-main {
  max-width: 900px;
  margin: 0 auto;
}

.tree-section {
  margin-bottom: var(--space-10);
}

.person-card {
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: var(--space-4);
  background: white;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  transition: all 0.3s ease;
  display: flex;
  gap: var(--space-4);
  align-items: flex-start;
}

.person-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
  transform: translateY(-2px);
}

.root-card {
  padding: var(--space-6);
  border-color: #d4b896;
  border-width: 2px;
}

.person-card.gender-M .card-avatar {
  background: linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%);
  color: #1976d2;
}

.person-card.gender-F .card-avatar {
  background: linear-gradient(135deg, #fce4ec 0%, #f8bbd0 100%);
  color: #c2185b;
}

.card-avatar {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-weight: bold;
  font-size: 28px;
  position: relative;
}

.card-avatar.small {
  width: 56px;
  height: 56px;
  font-size: 22px;
}

.card-avatar.tiny {
  width: 40px;
  height: 40px;
  font-size: 16px;
  border-radius: 6px;
}

.avatar-text {
  line-height: 1;
}

.generation-tag {
  position: absolute;
  bottom: -8px;
  left: 50%;
  transform: translateX(-50%);
  background: white;
  color: #666;
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 10px;
  border: 1px solid #e5e7eb;
  white-space: nowrap;
  font-weight: normal;
}

.card-info {
  flex: 1;
  min-width: 0;
}

.person-name {
  margin: 0 0 var(--space-2) 0;
  font-size: 20px;
  font-weight: 600;
  color: #111827;
}

.child-card .person-name {
  font-size: 17px;
}

.grandchild-card .person-name {
  font-size: 15px;
}

.meta-info {
  display: flex;
  gap: var(--space-3);
  align-items: center;
  margin-bottom: var(--space-2);
  font-size: 13px;
  color: #6b7280;
}

.meta-info.compact {
  gap: var(--space-2);
  font-size: 12px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: var(--space-1);
}

.bio-text {
  font-size: 13px;
  color: #6b7280;
  line-height: 1.6;
  margin: var(--space-2) 0;
}

.bio-text.short {
  font-size: 12px;
}

.spouses-list {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-2);
  flex-wrap: wrap;
  font-size: 13px;
}

.spouses-list .label {
  color: #9ca3af;
  font-weight: 500;
}

.spouse-tag {
  background: #fef3c7;
  color: #92400e;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 12px;
}

.card-actions {
  display: flex;
  gap: var(--space-2);
}

.action-btn {
  padding: var(--space-2) var(--space-3);
  border: 1px solid #d1d5db;
  background: white;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  color: #374151;
  transition: all 0.2s;
}

.action-btn:hover {
  background: #f9fafb;
  border-color: #8b4513;
  color: #8b4513;
}

.action-btn.mini {
  width: 28px;
  height: 28px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: bold;
}

.quick-stats {
  display: flex;
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.stat {
  background: #f3f4f6;
  color: #6b7280;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 11px;
}

.children-container {
  margin-top: var(--space-4);
  position: relative;
  padding-left: calc(var(--space-4) + 36px);
}

.connector-line {
  position: absolute;
  left: calc(var(--space-4) + 35px);
  width: 2px;
  background: #d1d5db;
}

.connector-line.top {
  top: 0;
  height: var(--space-4);
}

.connector-line.bottom {
  bottom: 0;
  height: var(--space-4);
}

.children-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: var(--space-4);
  position: relative;
}

.child-wrapper {
  position: relative;
}

.vertical-connector {
  position: absolute;
  left: -20px;
  top: 0;
  width: 2px;
  height: 100%;
  background: #d1d5eb;
}

.child-card {
  padding: var(--space-3);
}

.grandchildren-container {
  margin-top: var(--space-3);
  padding-left: var(--space-4);
  border-left: 2px solid #e5e7eb;
}

.nested-children {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.grandchild-card {
  padding: var(--space-2);
  flex-direction: row;
  align-items: center;
}

.card-info.minimal {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.gen-label {
  font-size: 11px;
  color: #9ca3af;
  background: #f3f4f6;
  padding: 2px 6px;
  border-radius: 4px;
}

.lifespan {
  font-size: 12px;
  color: #6b7280;
}

.layout-footer {
  margin-top: var(--space-12);
  padding-top: var(--space-8);
  border-top: 2px solid #e5e7eb;
}

.footer-content {
  max-width: 800px;
  margin: 0 auto;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-4);
  margin-bottom: var(--space-6);
}

.stat-box {
  text-align: center;
  padding: var(--space-4);
  background: #f9fafb;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
}

.stat-box strong {
  display: block;
  font-size: 28px;
  font-weight: 700;
  color: #111827;
  margin-bottom: var(--space-1);
}

.stat-box span {
  font-size: 13px;
  color: #6b7280;
}

.footer-meta {
  text-align: center;
  color: #9ca3af;
  font-size: 12px;
  line-height: 1.8;
}
</style>
