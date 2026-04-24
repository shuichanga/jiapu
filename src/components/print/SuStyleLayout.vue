<template>
  <div class="su-style-layout">
    <header class="layout-header">
      <h1 class="family-title">{{ familyName }} 族谱</h1>
      <p class="subtitle">苏式（苏轼体）横排格式</p>
    </header>
    
    <article class="tree-content">
      <section 
        v-for="(generation, genIndex) in generations" 
        :key="genIndex"
        class="generation-row"
      >
        <h3 class="gen-label">
          第{{ generation.generation }}代
          <span class="member-count">{{ generation.members.length }}人</span>
        </h3>
        
        <div class="members-container">
          <article 
            v-for="(member, memberIndex) in generation.members" 
            :key="member.id"
            class="member-card"
          >
            <div class="card-header">
              <span class="rank" v-if="member.rank">{{ member.rank }}</span>
              <h4 class="member-name">{{ member.name }}</h4>
              <span class="gender-icon" :class="member.gender === 'M' ? 'male' : 'female'">
                {{ member.gender === 'M' ? '♂' : '♀' }}
              </span>
            </div>
            
            <div class="card-body">
              <p class="info-item" v-if="member.zi">
                <strong>字：</strong>{{ member.zi }}
              </p>
              <p class="info-item" v-if="member.hao">
                <strong>号：</strong>{{ member.hao }}
              </p>
              <p class="info-item" v-if="member.birth_date || member.death_date">
                <strong>生卒：</strong>{{ member.birth_date || '?' }} - {{ member.death_date || '?' }}
              </p>
              <p class="info-item" v-if="member.occupation">
                <strong>职业：</strong>{{ member.occupation }}
              </p>
              <p class="bio-text" v-if="member.bio">{{ member.bio }}</p>
              
              <div class="spouses-section" v-if="member.spouses && member.spouses.length > 0">
                <strong>配偶：</strong>
                <span v-for="spouse in member.spouses" :key="spouse.id" class="spouse-name">
                  {{ spouse.name }}
                </span>
              </div>
            </div>
            
            <div class="children-info" v-if="member.childrenCount > 0">
              子{{ member.childrenCount }}人：
              <span v-for="(child, idx) in member.childrenNames" :key="idx">
                {{ child }}{{ idx < member.childrenNames.length - 1 ? '、' : '' }}
              </span>
            </div>
            
            <div class="connection-line" v-if="memberIndex < generation.members.length - 1"></div>
          </article>
        </div>
        
        <div class="gen-connection" v-if="genIndex < generations.length - 1">
          <div class="vertical-line"></div>
        </div>
      </section>
    </article>
    
    <footer class="layout-footer">
      <p>共 {{ totalMembers }} 人 | {{ generations.length }} 代</p>
      <p class="generate-time">生成时间：{{ currentTime }}</p>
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

const flattenTree = (nodes) => {
  const result = []
  
  const traverse = (nodeList, level = 0) => {
    nodeList.forEach((node, index) => {
      const rank = GenealogyDB.getChildRankInParent(node.id)
      
      result.push({
        ...node,
        rank: rank ? `第${rank}` : null,
        childrenCount: node.children ? node.children.length : 0,
        childrenNames: node.children ? node.children.map(c => c.name) : [],
        level
      })
      
      if (node.children && node.children.length > 0) {
        traverse(node.children, level + 1)
      }
    })
  }
  
  traverse(nodes)
  return result
}

const groupByGeneration = (flatData) => {
  const groups = {}
  
  flatData.forEach(member => {
    const gen = member.generation || 1
    if (!groups[gen]) {
      groups[gen] = {
        generation: gen,
        members: []
      }
    }
    groups[gen].members.push(member)
  })
  
  return Object.values(groups).sort((a, b) => a.generation - b.generation)
}

const allMembers = computed(() => {
  if (!props.treeData || props.treeData.length === 0) return []
  return flattenTree(props.treeData)
})

const generations = computed(() => {
  return groupByGeneration(allMembers.value)
})

const totalMembers = computed(() => {
  return allMembers.value.length
})

const currentTime = computed(() => {
  return new Date().toLocaleString('zh-CN')
})
</script>

<style scoped>
.su-style-layout {
  padding: var(--space-8);
  background: #fffef8;
  min-height: 100%;
  font-family: "SimSun", "STSong", serif;
  color: #2c1810;
}

.layout-header {
  text-align: center;
  margin-bottom: var(--space-8);
  padding-bottom: var(--space-6);
  border-bottom: 3px double #8b4513;
}

.family-title {
  font-size: 36px;
  font-weight: bold;
  color: #8b4513;
  margin: 0 0 var(--space-2) 0;
  letter-spacing: 8px;
}

.subtitle {
  font-size: 16px;
  color: #666;
  margin: 0;
}

.tree-content {
  position: relative;
}

.generation-row {
  margin-bottom: var(--space-8);
  position: relative;
}

.gen-label {
  font-size: 20px;
  font-weight: bold;
  color: #8b4513;
  margin: 0 0 var(--space-4) 0;
  padding-left: var(--space-4);
  border-left: 4px solid #8b4513;
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.member-count {
  font-size: 14px;
  font-weight: normal;
  color: #999;
  background: #f5f5f5;
  padding: 2px 8px;
  border-radius: 10px;
}

.members-container {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding-left: var(--space-6);
}

.member-card {
  background: white;
  border: 1px solid #d4c5b0;
  border-radius: 6px;
  padding: var(--space-4);
  position: relative;
  box-shadow: 0 1px 3px rgba(139, 69, 19, 0.08);
  transition: transform 0.2s, box-shadow 0.2s;
}

.member-card:hover {
  transform: translateX(4px);
  box-shadow: 0 2px 8px rgba(139, 69, 19, 0.15);
}

.card-header {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
  padding-bottom: var(--space-2);
  border-bottom: 1px dashed #e5d5c0;
}

.rank {
  background: #8b4513;
  color: white;
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: bold;
}

.member-name {
  font-size: 18px;
  font-weight: bold;
  color: #2c1810;
  margin: 0;
  flex: 1;
}

.gender-icon {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: bold;
}

.gender-icon.male {
  background: #e3f2fd;
  color: #1976d2;
}

.gender-icon.female {
  background: #fce4ec;
  color: #c2185b;
}

.card-body {
  margin-bottom: var(--space-3);
}

.info-item {
  font-size: 14px;
  line-height: 1.6;
  margin: var(--space-1) 0;
  color: #555;
}

.info-item strong {
  color: #8b4513;
  display: inline-block;
  width: 60px;
}

.bio-text {
  font-size: 13px;
  line-height: 1.8;
  color: #666;
  margin-top: var(--space-2);
  padding: var(--space-2);
  background: #fafaf8;
  border-left: 3px solid #d4c5b0;
  border-radius: 0 4px 4px 0;
}

.spouses-section {
  font-size: 14px;
  color: #555;
  margin-top: var(--space-2);
}

.spouses-section strong {
  color: #8b4513;
}

.spouse-name {
  margin-right: var(--space-2);
  color: #c2185b;
  font-style: italic;
}

.children-info {
  font-size: 13px;
  color: #777;
  padding-top: var(--space-2);
  border-top: 1px dotted #e5d5c0;
}

.connection-line {
  position: absolute;
  left: 20px;
  top: 100%;
  width: 2px;
  height: var(--space-4);
  background: linear-gradient(to bottom, #d4c5b0, transparent);
}

.gen-connection {
  position: relative;
  height: 30px;
  margin-left: var(--space-6);
}

.vertical-line {
  position: absolute;
  left: 20px;
  top: 0;
  width: 2px;
  height: 100%;
  background: repeating-linear-gradient(
    to bottom,
    #d4c5b0 0px,
    #d4c5b0 8px,
    transparent 8px,
    transparent 16px
  );
}

.layout-footer {
  text-align: center;
  margin-top: var(--space-8);
  padding-top: var(--space-6);
  border-top: 2px solid #d4c5b0;
  color: #999;
  font-size: 13px;
}

.generate-time {
  margin-top: var(--space-2);
}
</style>
