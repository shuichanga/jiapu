<template>
  <div class="ou-style-layout">
    <header class="layout-header">
      <h1 class="family-title">{{ familyName }} 族谱</h1>
      <p class="subtitle">欧式（欧阳修体）宝塔格式</p>
    </header>
    
    <article class="tree-content">
      <section 
        v-for="(level, levelIndex) in treeLevels" 
        :key="levelIndex"
        :class="['tree-level', `level-${levelIndex + 1}`]"
        :style="{ '--level-index': levelIndex }"
      >
        <div class="level-members">
          <article 
            v-for="(member, memberIndex) in level.members" 
            :key="member.id"
            :class="['member-node', { 'has-children': member.hasChildren }]"
            :style="getNodeStyle(levelIndex, memberIndex, level.members.length)"
          >
            <div class="node-content">
              <div class="node-header">
                <span class="generation-badge">第{{ member.generation }}代</span>
                <span class="gender-badge" :class="member.gender === 'M' ? 'male' : 'female'">
                  {{ member.gender === 'M' ? '男' : '女' }}
                </span>
              </div>
              
              <h4 class="node-name">{{ member.name }}</h4>
              
              <div class="node-details">
                <p v-if="member.zi || member.hao">
                  <span v-if="member.zi">字{{ member.zi }}</span>
                  <span v-if="member.zi && member.hao"> / </span>
                  <span v-if="member.hao">号{{ member.hao }}</span>
                </p>
                <p v-if="member.birth_date || member.death_date">
                  {{ member.birth_date || '?' }} - {{ member.death_date || '?' }}
                </p>
              </div>
            </div>
            
            <div class="children-line" v-if="member.hasChildren"></div>
          </article>
        </div>
        
        <div class="level-connector" v-if="levelIndex < treeLevels.length - 1">
          <svg class="connector-svg" :width="getConnectorWidth(level)" height="40" preserveAspectRatio="none">
            <line 
              v-for="(member, idx) in level.members" 
              :key="idx"
              v-show="member.hasChildren"
              :x1="getChildPosition(levelIndex, idx, level.members.length)"
              y1="0"
              :x2="getChildPosition(levelIndex, idx, level.members.length)"
              y2="20"
              stroke="#8b4513"
              stroke-width="2"
            />
          </svg>
        </div>
      </section>
    </article>
    
    <footer class="layout-footer">
      <div class="footer-stats">
        <div class="stat-item">
          <strong>总人数：</strong>{{ totalMembers }}人
        </div>
        <div class="stat-item">
          <strong>代数：</strong>{{ treeLevels.length }}代
        </div>
        <div class="stat-item">
          <strong>生成时间：</strong>{{ currentTime }}
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { GenealogyDB } from '../../utils/db'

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

const buildTreeLevels = (nodes) => {
  const levels = {}
  
  const traverse = (nodeList, currentLevel = 0) => {
    nodeList.forEach(node => {
      const gen = node.generation || (currentLevel + 1)
      
      if (!levels[gen]) {
        levels[gen] = {
          generation: gen,
          members: []
        }
      }
      
      levels[gen].members.push({
        ...node,
        hasChildren: node.children && node.children.length > 0
      })
      
      if (node.children && node.children.length > 0) {
        traverse(node.children, currentLevel + 1)
      }
    })
  }
  
  traverse(nodes)
  
  return Object.values(levels).sort((a, b) => a.generation - b.generation)
}

const treeLevels = computed(() => {
  if (!props.treeData || props.treeData.length === 0) return []
  return buildTreeLevels(props.treeData)
})

const totalMembers = computed(() => {
  return treeLevels.value.reduce((sum, level) => sum + level.members.length, 0)
})

const currentTime = computed(() => {
  return new Date().toLocaleString('zh-CN')
})

const getNodeStyle = (levelIndex, memberIndex, totalMembersInLevel) => {
  const maxWidth = Math.min(totalMembersInLevel * 180, 700)
  const nodeWidth = Math.min(160, maxWidth / totalMembersInLevel)
  const gap = Math.max(8, (maxWidth - nodeWidth * totalMembersInLevel) / (totalMembersInLevel + 1))
  
  return {
    width: `${nodeWidth}px`,
    marginLeft: memberIndex === 0 ? `${gap}px` : `${gap}px`
  }
}

const getConnectorWidth = (level) => {
  const maxWidth = Math.min(level.members.length * 180, 700)
  return maxWidth + 40
}

const getChildPosition = (levelIndex, memberIndex, totalMembers) => {
  const maxWidth = Math.min(totalMembers * 180, 700)
  const nodeWidth = Math.min(160, maxWidth / totalMembers)
  const gap = Math.max(8, (maxWidth - nodeWidth * totalMembers) / (totalMembers + 1))
  
  let position = gap
  for (let i = 0; i <= memberIndex; i++) {
    position += (i < memberIndex ? nodeWidth + gap : nodeWidth / 2)
  }
  
  return position + 20
}
</script>

<style scoped>
.ou-style-layout {
  padding: var(--space-8);
  background: linear-gradient(to bottom, #fffbf5 0%, #fffef8 100%);
  min-height: 100%;
  font-family: "KaiTi", "STKaiti", serif;
  color: #2c1810;
}

.layout-header {
  text-align: center;
  margin-bottom: var(--space-10);
  padding-bottom: var(--space-6);
  border-bottom: 3px solid #8b4513;
  position: relative;
}

.layout-header::before,
.layout-header::after {
  content: '';
  position: absolute;
  bottom: -6px;
  width: 12px;
  height: 12px;
  background: #8b4513;
  transform: rotate(45deg);
}

.layout-header::before {
  left: calc(50% - 150px);
}

.layout-header::after {
  right: calc(50% - 150px);
}

.family-title {
  font-size: 42px;
  font-weight: bold;
  color: #8b4513;
  margin: 0 0 var(--space-3) 0;
  letter-spacing: 12px;
  text-shadow: 2px 2px 4px rgba(139, 69, 19, 0.1);
}

.subtitle {
  font-size: 18px;
  color: #666;
  margin: 0;
  letter-spacing: 4px;
}

.tree-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
}

.tree-level {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--space-4) 0;
}

.level-members {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 0;
  max-width: 750px;
  width: 100%;
}

.member-node {
  background: white;
  border: 2px solid #d4b896;
  border-radius: 8px;
  padding: var(--space-3);
  box-shadow: 0 2px 8px rgba(139, 69, 19, 0.12);
  transition: all 0.3s ease;
  position: relative;
  min-width: 140px;
}

.member-node:hover {
  transform: translateY(-4px);
  box-shadow: 0 6px 16px rgba(139, 69, 19, 0.2);
  border-color: #8b4513;
}

.member-node.has-children {
  border-bottom: 3px solid #8b4513;
}

.node-content {
  text-align: center;
}

.node-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-2);
  font-size: 11px;
}

.generation-badge {
  background: #f5e6d3;
  color: #8b4513;
  padding: 2px 6px;
  border-radius: 10px;
  font-weight: bold;
}

.gender-badge {
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: bold;
  font-size: 11px;
}

.gender-badge.male {
  background: #e3f2fd;
  color: #1976d2;
}

.gender-badge.female {
  background: #fce4ec;
  color: #c2185b;
}

.node-name {
  font-size: 18px;
  font-weight: bold;
  color: #2c1810;
  margin: 0 0 var(--space-2) 0;
  line-height: 1.3;
}

.node-details {
  font-size: 12px;
  color: #666;
  line-height: 1.6;
}

.node-details p {
  margin: 2px 0;
}

.children-line {
  position: absolute;
  bottom: -20px;
  left: 50%;
  transform: translateX(-50%);
  width: 2px;
  height: 20px;
  background: linear-gradient(to bottom, #8b4513, transparent);
}

.level-connector {
  width: 100%;
  max-width: 750px;
  height: 40px;
  position: relative;
  display: flex;
  justify-content: center;
}

.connector-svg {
  overflow: visible;
}

.layout-footer {
  margin-top: var(--space-10);
  padding: var(--space-6);
  background: linear-gradient(to right, transparent, rgba(212, 184, 150, 0.15), transparent);
  border-top: 2px solid #d4b896;
}

.footer-stats {
  display: flex;
  justify-content: center;
  gap: var(--space-8);
  font-size: 14px;
  color: #666;
}

.stat-item strong {
  color: #8b4513;
  margin-right: var(--space-1);
}
</style>
