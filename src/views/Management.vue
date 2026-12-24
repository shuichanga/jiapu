<template>
  <div class="management-page">
    <template v-if="state.dbLoaded">
    <!-- 子视图一：人员管理（原 16/8 布局，用 v-show 保留树实例与展开状态） -->
    <el-row :gutter="20" class="main-content" v-show="activeSubView === 'person'">
      <el-col :span="16" class="tree-col">
        <div class="tree-wrap">
          <GenealogyTree
            ref="treeRef"
            :has-first-person="hasFirstPerson"
            :readonly="state.readOnly"
            @select="handleSelectPerson"
            @add-spouse="handleAddSpouse"
            @add-child="handleAddChild"
            @add-first-person="handleAddFirstPerson"
            @reorder-children="handleReorderChildren"
            @open-db="handleOpenDb"
            @save-db="handleSaveDb"
            @save-as-db="handleSaveAsDb"
            @export-backup="openBackupDialog"
            @import-merge="openImportDialog"
            @gan-zhi-conversion="handleGanZhiConversion"
          >
            <template #header-extra>
              <div class="tree-header-extra">
                <el-tag :type="state.readOnly ? 'info' : 'success'" size="small" effect="plain">
                  {{ state.readOnly ? '数据源：在线库（只读）' : '数据源：本地库' }}
                </el-tag>
                <el-button
                  v-if="!state.readOnly && hasSyncPerm()"
                  type="primary"
                  size="small"
                  @click="publishDialogVisible = true"
                >
                  发布在线库
                </el-button>
              </div>
            </template>
          </GenealogyTree>

        </div>
      </el-col>
      <el-col :span="8" class="detail-col" :class="{ 'is-open': detailDrawerOpen }">
        <PersonEditor
          :person="state.selectedPerson"
          :closable="isNarrow"
          @saved="handlePersonSaved"
          @deleted="handlePersonDeleted"
          @view-person="handleViewPerson"
          @preview-change="bioPreviewText = $event"
          @close="closeDetailDrawer"
        />
      </el-col>
    </el-row>

    <!-- 窄屏侧滑抽屉遮罩：点空白处收起人员信息抽屉 -->
    <div
      v-if="isNarrow && detailDrawerOpen"
      class="detail-backdrop"
      aria-hidden="true"
      @click="closeDetailDrawer"
    ></div>

    <!-- 子视图二：谱首文页（v-show 保留组件实例，切换来回不丢数据） -->
    <div class="frontmatter-view" v-show="activeSubView === 'frontmatter'">
      <FrontMatterPanel ref="frontMatterRef" :readonly="state.readOnly" @saved="handleFrontMatterSaved" />
    </div>

    <!-- 页面级左下悬浮导航：两子视图切换 + 行传气泡入口，脱离文档流零占位。
         挂在页面层（非树内），切到谱首文页时切换按钮仍在；行传按钮仅人员视图有意义。 -->
    <div class="view-rail">
      <!-- 行传按钮放最上：bottom 定位下隐藏它时，下面两个切换按钮贴底不动、不跳位 -->
      <button
        v-if="activeSubView === 'person'"
        type="button"
        class="rail-btn rail-bio"
        title="查看当前人员行传"
        @click="openBioBubbleManually"
      ><span>行传</span></button>
      <button
        type="button"
        class="rail-btn"
        :class="{ active: activeSubView === 'person' }"
        @click="handleSwitchPersonView"
      ><span>人员</span><span>管理</span></button>
      <button
        type="button"
        class="rail-btn"
        :class="{ active: activeSubView === 'frontmatter' }"
        @click="handleSwitchFrontMatter"
      ><span>谱首</span><span>文页</span></button>
    </div>

    <!-- 行传气泡面板：从悬浮导航左下角展开，浮在内容上层、不占布局 -->
    <Transition name="bubble">
      <aside
        v-if="activeSubView === 'person' && bioBubbleExpanded"
        class="bio-bubble-panel"
      >
        <header class="bio-bubble-head">
          <span class="bio-bubble-title">行传 · 实时拼接</span>
          <button type="button" class="bio-bubble-close" aria-label="收起" @click="closeBioBubbleManually">×</button>
        </header>
        <div class="bio-bubble-body">
          <p v-if="bioPreviewText" class="bio-bubble-text">{{ bioPreviewText }}</p>
          <p v-else class="bio-bubble-empty">（选中的人员暂无行传内容）</p>
        </div>
      </aside>
    </Transition>
    </template>

    <el-empty v-if="!state.dbLoaded" description="请先打开或创建数据库" :image-size="200">
      <template #description>
        <p>点击"打开数据库"选择族谱文件夹加载</p>
        <p>或点击"创建新族谱"开始编修</p>
      </template>
      <div class="empty-actions">
        <el-button type="primary" @click="handleOpenDb">打开数据库</el-button>
        <el-button @click="handleSaveAsDb">创建新族谱</el-button>
      </div>
    </el-empty>

    <!-- 打开数据库：每次先选打开方式（上次的库 / 换一个文件夹） -->
    <el-dialog
      v-model="openSourceDialogVisible"
      title="打开数据库"
      width="440px"
      destroy-on-close
    >
      <p style="margin:0 0 16px;font-size:13px;color:var(--el-text-color-regular)">
        请选择打开方式：
      </p>
      <div class="open-source-options">
        <button
          v-if="lastFolderLabel"
          type="button"
          class="open-source-card"
          @click="openLastFolder"
        >
          <strong>打开上次的库</strong>
          <span>{{ lastFolderLabel }}</span>
          <em>沿用上次使用的文件夹，无需重新选择</em>
        </button>
        <button type="button" class="open-source-card" @click="pickNewFolder">
          <strong>换一个文件夹</strong>
          <span>重新选择库文件夹</span>
          <em>打开另一份族谱，或上次的库已移动</em>
        </button>
      </div>
    </el-dialog>

    <!-- 族谱文件夹内有多个 .db 时，选择要打开的库 -->
    <el-dialog
      v-model="openDbDialogVisible"
      title="选择族谱文件"
      width="420px"
      destroy-on-close
    >
      <p style="margin:0 0 12px;font-size:13px;color:var(--el-text-color-regular)">
        该文件夹内有多个数据库文件，请选择要打开的族谱：
      </p>
      <el-select v-model="selectedDbFileName" placeholder="请选择" style="width:100%">
        <el-option
          v-for="f in dbFileOptions"
          :key="f.name"
          :label="f.name"
          :value="f.name"
        />
      </el-select>
      <template #footer>
        <el-button @click="openDbDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSelectDbFile">打开</el-button>
      </template>
    </el-dialog>

    <!-- 发布在线库对话框（站长：选代数范围 → 生成完整子集 → 整库上传替换） -->
    <el-dialog
      v-model="publishDialogVisible"
      title="发布在线库"
      width="440px"
      destroy-on-close
    >
      <el-form label-width="90px">
        <el-form-item label="起始代数">
          <el-select v-model.number="pubStart" style="width: 100%">
            <el-option v-for="g in pubGenOptions" :key="g" :value="g" :label="'第 ' + g + ' 代'" />
          </el-select>
        </el-form-item>
        <el-form-item label="代数范围">
          <el-select
            v-model="pubRange"
            filterable
            allow-create
            default-first-option
            style="width: 100%"
            placeholder="选择或输入代数（如 18）"
          >
            <el-option value="all" label="全部" />
            <el-option v-for="n in pubRangeOptions" :key="n" :value="n" :label="n + ' 代'" />
          </el-select>
        </el-form-item>
        <p v-if="pubRangeInvalid" class="publish-meta publish-error">
          代数范围需为正整数（如 18），或选择「全部」。
        </p>
        <p v-else class="publish-meta">
          将发布第 {{ pubStart }} ~ {{ pubEndGen }} 代共 {{ pubPersonCount }} 人，上传后整体替换当前在线库（私版随即只读展示新版）。
        </p>
      </el-form>
      <template #footer>
        <el-button @click="publishDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="publishing" :disabled="pubRangeInvalid" @click="handlePublish">发布</el-button>
      </template>
    </el-dialog>

    <!-- 导出备份对话框：以某人为始祖导出整条分支 .db -->
    <el-dialog
      v-model="backupDialogVisible"
      title="导出备份"
      width="460px"
      destroy-on-close
    >
      <el-form label-width="90px">
        <el-form-item label="始祖">
          <el-select
            v-model="backupRootId"
            filterable
            placeholder="搜索并选择作为分支始祖的人"
            style="width: 100%"
            @change="onBackupRootChange"
          >
            <el-option
              v-for="p in backupRootOptions"
              :key="p.value"
              :value="p.value"
              :label="p.label"
            />
          </el-select>
        </el-form-item>
        <p class="publish-meta" v-if="backupRootInfo">
          将导出「{{ backupRootName }}」及其全部直系后代、配偶共 {{ backupRootInfo.personCount }} 人
          （直系 {{ backupRootInfo.lineageCount }} 人 · 配偶 {{ backupRootInfo.spouseCount }} 人，第
          {{ backupRootInfo.genMin }} ~ {{ backupRootInfo.genMax }} 代），含关系与照片；导入后整条分支挂到指定人名下，代数连续。
        </p>
      </el-form>
      <template #footer>
        <el-button @click="backupDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="backingUp" :disabled="!backupRootId || !backupRootInfo" @click="handleExportBackup">导出</el-button>
      </template>
    </el-dialog>

    <!-- 导入合并对话框：读入子集 .db，指定挂载目标，去重后合并 -->
    <el-dialog
      v-model="importDialogVisible"
      title="导入合并"
      width="640px"
      destroy-on-close
    >
      <p v-if="importInfo" class="import-summary">
        文件 {{ importInfo.fileName }} · 共 {{ importInfo.personCount }} 人 · 第 {{ importInfo.genMin }} ~ {{ importInfo.genMax }} 代 · 顶层 {{ importInfo.roots.length }} 人 · 内嵌照片 {{ importInfo.photoCount }} 张
        <template v-if="importInfo.bookInfoCount || importInfo.frontMatterCount">
          <br />含族谱信息 {{ importInfo.bookInfoCount }} 项 · 谱首文页 {{ importInfo.frontMatterCount }} 篇
        </template>
      </p>
      <el-form label-width="100px">
        <el-form-item label="插入名下">
          <el-select
            v-model="importTargetId"
            filterable
            placeholder="搜索并选择当前族谱中的人员"
            style="width: 100%"
          >
            <el-option
              v-for="p in importTargetOptions"
              :key="p.value"
              :value="p.value"
              :label="p.label"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <div v-if="importInfo && importInfo.duplicates.length" class="import-dups">
        <p class="import-section-title">疑似重复（默认跳过，可改为强制导入）</p>
        <el-table :data="importInfo.duplicates" size="small" max-height="220">
          <el-table-column prop="name" label="导入人员" min-width="100" />
          <el-table-column label="性别" width="60">
            <template #default="{ row }">{{ row.gender === 'M' ? '男' : '女' }}</template>
          </el-table-column>
          <el-table-column prop="generation" label="代数" width="70" />
          <el-table-column prop="existingName" label="库内同名" min-width="100" />
          <el-table-column label="处理" width="130">
            <template #default="{ row }">
              <el-select v-model="importPolicy[row.id]" style="width: 100%">
                <el-option value="skip" label="跳过（复用）" />
                <el-option value="import" label="强制导入" />
              </el-select>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <el-checkbox v-model="backupBeforeMerge" class="import-backup-check">
        合并前自动下载当前族谱完整备份
      </el-checkbox>
      <p class="publish-meta">
        导入集的直系始祖将挂到所选人名下，配偶随 marriage 关系保留且代数与配偶一致；代数仅重算新导入分支，已有人员不变。
      </p>
      <p class="publish-meta">
        族谱信息（书名、作者、堂号等）以当前库为准，仅补齐当前库留空的字段；谱首文页按「类型 + 标题」去重追加，标题相同者保留当前库。
      </p>
      <template #footer>
        <el-button @click="importDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="importing" :disabled="!importTargetId" @click="handleImportConfirm">
          开始合并
        </el-button>
      </template>
    </el-dialog>

    <!-- 添加人员对话框 -->
    <el-dialog
      v-model="addPersonDialogVisible"
      :title="addPersonDialogTitle"
      width="500px"
      destroy-on-close
    >
        <el-form :model="addPersonForm" label-width="100px" :rules="addPersonRules" ref="addPersonFormRef">
        <el-form-item label="谱名" prop="name">
          <el-input v-model="addPersonForm.name" placeholder="谱面显示名，如：文渊公" />
        </el-form-item>

        <el-form-item label="名讳">
          <el-input v-model="addPersonForm.hui" placeholder="行传用本名（可不填，后补）" />
        </el-form-item>

        <el-form-item label="性别" prop="gender">
          <el-radio-group v-model="addPersonForm.gender">
            <el-radio label="M">男</el-radio>
            <el-radio label="F">女</el-radio>
          </el-radio-group>
        </el-form-item>

        <el-form-item v-if="addPersonType === 'spouse'" label="婚配类型">
          <el-select v-model="addPersonForm.marriage_type" style="width: 100%" clearable>
            <el-option label="元配" value="元配" />
            <el-option label="继配" value="继配" />
            <el-option label="招赘" value="招赘" />
            <el-option label="入赘" value="入赘" />
          </el-select>
        </el-form-item>

        <p class="add-person-tip">其余信息（字、号、排行、生卒葬、履历等）可在创建后的人员详情中补全。</p>
      </el-form>
      
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="addPersonDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="handleAddPersonConfirm" :loading="addPersonLoading">确定</el-button>
        </span>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, inject, computed, onMounted, onUnmounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { FolderOpened, Download, Plus, Calendar } from '@element-plus/icons-vue'
import GenealogyTree from '../components/GenealogyTree.vue'
import PersonEditor from '../components/PersonEditor.vue'
import FrontMatterPanel from './FrontMatterPanel.vue'
import { GenealogyDB } from '../utils/db'
import {
  getLastFolder,
  setLastFolder,
  queryFolderPermission,
  requestFolderPermission,
  listDbFiles
} from '../utils/dirHandleStore'
import { env } from '../utils/siteConfig'
import { authState, hasSyncPerm, refreshMe } from '../utils/auth'

// 从全局状态获取数据库状态
const { state, actions } = inject('store')
const treeRef = ref(null)
const treeDataVersion = ref(0)

/* 族谱管理子视图：人员管理 / 谱首文页（组件内切换，树实例保留不销毁） */
const activeSubView = ref('person')
const frontMatterRef = ref(null)
/* 切到谱首文页时刷新一次，保证看到数据库最新文页 */
watch(activeSubView, v => {
  if (v === 'frontmatter' && frontMatterRef.value) frontMatterRef.value.load()
})
/* 文页保存后无需动树，保留钩子以便将来联动排版页 */
function handleFrontMatterSaved() {}

/* 窄屏（≤900px）：人员详情由并排栏改为点击人员后侧滑抽屉，行传拼接不自动弹出 */
const narrowQuery = window.matchMedia('(max-width: 900px)')
const isNarrow = ref(narrowQuery.matches)
const detailDrawerOpen = ref(false)
const onNarrowChange = (e) => {
  isNarrow.value = e.matches
  if (!e.matches) detailDrawerOpen.value = false
}
onMounted(() => narrowQuery.addEventListener('change', onNarrowChange))
onUnmounted(() => narrowQuery.removeEventListener('change', onNarrowChange))

const openDetailDrawer = () => {
  detailDrawerOpen.value = true
  bioBubbleExpanded.value = false
}

const closeDetailDrawer = () => {
  detailDrawerOpen.value = false
}

const handleSwitchPersonView = () => {
  activeSubView.value = 'person'
  if (isNarrow.value && state.selectedPerson) openDetailDrawer()
}

const handleSwitchFrontMatter = () => {
  activeSubView.value = 'frontmatter'
  detailDrawerOpen.value = false
  bioBubbleExpanded.value = false
}

// 统一刷新树并触发依赖树内容的计算属性（如「添加始祖」禁用态）
const refreshTree = (options) => {
  treeDataVersion.value += 1
  if (treeRef.value) treeRef.value.loadTreeData(options)
}

// 族谱树下方浮动行传气泡：文本来自 PersonEditor 实时拼接。
// 手动关闭后不再随选人自动展开；手动点开后恢复自动展开。
const bioPreviewText = ref('')
const bioBubbleExpanded = ref(false)
const bioBubbleManuallyClosed = ref(false)

const openBioBubbleManually = () => {
  // 窄屏下点「行传」才展开行传拼接，同时收起人员抽屉，让族谱树有完整视野
  if (isNarrow.value) {
    detailDrawerOpen.value = false
    const next = !bioBubbleExpanded.value
    bioBubbleExpanded.value = next
    bioBubbleManuallyClosed.value = !next
    return
  }
  bioBubbleExpanded.value = true
  bioBubbleManuallyClosed.value = false
}

const closeBioBubbleManually = () => {
  bioBubbleExpanded.value = false
  bioBubbleManuallyClosed.value = true
}

// 检查是否存在始祖（第1代人员）；依赖 treeDataVersion，增删人员后重新计算
const hasFirstPerson = computed(() => {
  treeDataVersion.value
  if (!state.dbLoaded && state.dbSource !== 'local') return false
  try {
    const roots = GenealogyDB.getRootPersons()
    return roots.length > 0
  } catch (error) {
    return false
  }
})

// 添加人员对话框相关
const addPersonDialogVisible = ref(false)
const addPersonDialogTitle = ref('')
const addPersonLoading = ref(false)
const addPersonFormRef = ref(null)
const addPersonForm = reactive({
  name: '',
  hui: '',
  gender: 'M',
  zi: '',
  hao: '',
  排行: '',
  birth_date: '',
  death_date: '',
  life_status: '',
  age_at_death: null,
  occupation: '',
  bio: '',
  marriage_type: '元配',
  shang: 0,
  generation: 1
})
const addPersonRules = {
  name: [{ required: true, message: '请输入谱名', trigger: 'blur' }],
  gender: [{ required: true, message: '请选择性别', trigger: 'change' }]
}

// 当前添加人员的类型和关联人员
const addPersonType = ref('') // 'spouse', 'child', 'first'
const addPersonRelation = ref(null)

// 打开添加人员对话框
const openAddPersonDialog = (type, relationPerson = null) => {
  addPersonType.value = type
  addPersonRelation.value = relationPerson
  
  // 重置表单
  Object.assign(addPersonForm, {
    name: '',
    hui: '',
    gender: type === 'spouse' ? (relationPerson?.gender === 'M' ? 'F' : 'M') : 'M',
    zi: '',
    hao: '',
    排行: '',
    birth_date: '',
    death_date: '',
    age_at_death: null,
    occupation: '',
    bio: '',
    marriage_type: type === 'spouse'
      ? (relationPerson && GenealogyDB.getSpouses(relationPerson.id).length > 0 ? '继配' : '元配')
      : '元配',
    shang: 0,
    generation: type === 'child' ? (relationPerson?.generation + 1) : (relationPerson?.generation || 1)
  })
  
  // 设置对话框标题
  if (type === 'spouse') {
    addPersonDialogTitle.value = `为 ${relationPerson?.name} 添加配偶`
  } else if (type === 'child') {
    addPersonDialogTitle.value = `为 ${relationPerson?.name} 添加子女`
  } else {
    addPersonDialogTitle.value = '添加始祖'
  }
  
  addPersonDialogVisible.value = true
}

// 在世状态联动：填逝世日期自动标已故，清空则由用户重新选
watch(() => addPersonForm.death_date, (val) => {
  if (val != null && String(val).trim() !== '') addPersonForm.life_status = '已故'
  else if (addPersonForm.life_status === '已故') addPersonForm.life_status = ''
})

// 确认添加人员
const handleAddPersonConfirm = async () => {
  if (!addPersonFormRef.value) return
  
  await addPersonFormRef.value.validate(async (valid) => {
    if (!valid) return
    
    addPersonLoading.value = true
    try {
      const newPerson = {
        name: addPersonForm.name,
        hui: addPersonForm.hui || null,
        gender: addPersonForm.gender,
        generation: addPersonForm.generation,
        zi: addPersonForm.zi || null,
        hao: addPersonForm.hao || null,
        排行: addPersonForm.排行 || null,
        birth_date: addPersonForm.birth_date || null,
        death_date: addPersonForm.death_date || null,
        life_status: addPersonForm.life_status || '',
        age_at_death: addPersonForm.age_at_death || null,
        occupation: addPersonForm.occupation || null,
        bio: addPersonForm.bio || null,
        shang: addPersonForm.shang ? 1 : 0
      }

      // 添加子女时同步写 persons.father_id/mother_id（与 parent_child 双轨保持一致）
      if (addPersonType.value === 'child' && addPersonRelation.value) {
        if (addPersonRelation.value.gender === 'M') {
          newPerson.father_id = addPersonRelation.value.id
        } else {
          newPerson.mother_id = addPersonRelation.value.id
        }
      }

      const newId = GenealogyDB.addPerson(newPerson)
      
      // 根据类型创建关系
      if (addPersonType.value === 'spouse' && addPersonRelation.value) {
        const husbandId = addPersonRelation.value.gender === 'M' ? addPersonRelation.value.id : newId
        const wifeId = addPersonRelation.value.gender === 'M' ? newId : addPersonRelation.value.id
        const spouses = GenealogyDB.getSpouses(husbandId)
        const marriageOrder = spouses.length + 1
        const marriageType = addPersonForm.marriage_type || (marriageOrder === 1 ? '元配' : '继配')
        GenealogyDB.addMarriage(husbandId, wifeId, marriageOrder, marriageType)
      } else if (addPersonType.value === 'child' && addPersonRelation.value) {
        GenealogyDB.addParentChild(addPersonRelation.value.id, newId, addPersonRelation.value.gender === 'M' ? 'father' : 'mother')
        // 新增手填排行 → 反写树顺序（跨性别槽位不动，同性别组内定位）
        if (newPerson.排行) {
          const r = GenealogyDB.reorderByRank(newId, newPerson.排行, addPersonRelation.value.id)
          if (r.ok && r.appliedRank && r.appliedRank !== newPerson.排行) {
            ElMessage.info(`排行按同性别实际人数调整为「${r.appliedRank}」`)
          }
        }
      }
      
      // 实时保存到数据库
      await GenealogyDB.saveFile()
      
      ElMessage.success('添加成功')
      addPersonDialogVisible.value = false
      
      if (treeRef.value) {
        refreshTree()
      }
      
      // 选中新添加的人员
      actions.setSelectedPerson({ ...newPerson, id: newId })
    } catch (error) {
      console.error('添加失败:', error)
      ElMessage.error('添加失败: ' + error.message)
    } finally {
      addPersonLoading.value = false
    }
  })
}

/* ============ 打开族谱：选文件夹 → 定位 .db → 绑定同级 photos ============
 * 每次点「打开数据库」都先弹二选一：上次的库 / 换一个文件夹。
 * 不再静默复用上次目录——否则用户想换库时会被反复拉回旧库，既换不了库，
 * 也无法切到本地库（readOnly 一直为 true，发布在线库按钮因此不显示）。 */
const openSourceDialogVisible = ref(false)
const openDbDialogVisible = ref(false)
const dbFileOptions = ref([])
const selectedDbFileName = ref('')
const lastFolderLabel = ref('')
let pendingDirHandle = null

// 读取上次库信息，仅用于对话框展示（不在这里静默打开）
const loadLastFolderLabel = async () => {
  const last = await getLastFolder()
  lastFolderLabel.value = last && last.handle ? (last.dbName || '上次使用的文件夹') : ''
}

const handleOpenDb = async () => {
  if (!window.showDirectoryPicker) {
    ElMessage.error('请使用 Chrome / Edge 浏览器打开本地族谱文件夹')
    return
  }
  await loadLastFolderLabel()
  openSourceDialogVisible.value = true
}

// 分支一：打开上次的库（需要时重新授权）
const openLastFolder = async () => {
  openSourceDialogVisible.value = false
  const last = await getLastFolder()
  if (!last || !last.handle) {
    ElMessage.info('没有找到上次的库，请选择一个文件夹')
    await pickNewFolder()
    return
  }
  const perm = await queryFolderPermission(last.handle, 'readwrite')
  if (perm === 'denied' || perm === 'unsupported') {
    ElMessage.warning('上次文件夹无权访问，请重新选择')
    await pickNewFolder()
    return
  }
  if (perm === 'prompt') {
    try {
      await ElMessageBox.confirm(
        '上次文件夹需要重新授权（浏览器的安全要求），授权后即可打开。',
        '重新授权',
        { type: 'info', confirmButtonText: '授权并打开', cancelButtonText: '换一个文件夹' }
      )
      if (!await requestFolderPermission(last.handle, 'readwrite')) {
        await pickNewFolder()
        return
      }
    } catch (e) {
      await pickNewFolder()
      return
    }
  }
  await resolveDbInFolder(last.handle, last.dbName)
}

// 分支二：重新选一个文件夹
const pickNewFolder = async () => {
  openSourceDialogVisible.value = false
  let dirHandle
  try {
    dirHandle = await window.showDirectoryPicker()
  } catch (e) {
    if (e.name !== 'AbortError') ElMessage.error('选择文件夹失败：' + e.message)
    return
  }
  await resolveDbInFolder(dirHandle, '')
}

// 共用：列出文件夹内 .db，单库直接开、多库让用户选
const resolveDbInFolder = async (dirHandle, preferred) => {
  let dbFiles
  try {
    dbFiles = await listDbFiles(dirHandle)
  } catch (e) {
    ElMessage.error('读取文件夹失败：' + (e?.message || e))
    return
  }
  if (!dbFiles.length) {
    ElMessage.warning('该文件夹内没有找到 .db / .sqlite 文件')
    return
  }
  if (dbFiles.length === 1) {
    await doOpenDb(dirHandle, dbFiles[0])
    return
  }
  dbFileOptions.value = dbFiles
  selectedDbFileName.value = dbFiles.some(f => f.name === preferred) ? preferred : dbFiles[0].name
  pendingDirHandle = dirHandle
  openDbDialogVisible.value = true
}

const handleSelectDbFile = async () => {
  const target = dbFileOptions.value.find(f => f.name === selectedDbFileName.value)
  if (!target || !pendingDirHandle) return
  openDbDialogVisible.value = false
  await doOpenDb(pendingDirHandle, target)
}

const doOpenDb = async (dirHandle, target) => {
  const success = await GenealogyDB.openFile(target.handle)
  if (!success) return

  // 绑定文件夹句柄：只检测同级 photos 是否存在，不自动创建
  const photosExists = await GenealogyDB.setDirectoryHandle(dirHandle)
  await setLastFolder(dirHandle, target.name)

  actions.setDbLoaded(true)
  actions.setDbSource(GenealogyDB.getDbSource())
  ElMessage.success('族谱加载成功')

  // 有照片记录但缺 photos 才提示；无记录完全不打扰
  const photoCount = GenealogyDB.getPhotoRecordCount()
  if (photoCount > 0 && !photosExists) {
    try {
      await ElMessageBox.confirm(
        `该族谱记录了 ${photoCount} 位人物的照片，但文件夹内未找到 photos 子文件夹，照片将无法显示。是否现在创建？`,
        '缺少照片文件夹',
        { type: 'warning', confirmButtonText: '现在创建', cancelButtonText: '稍后处理' }
      )
      await GenealogyDB.createPhotosDirectory()
      ElMessage.success('已创建 photos 文件夹')
    } catch (e) { /* 稍后处理 */ }
  }

  if (treeRef.value) refreshTree({ resetExpand: true })
}

// 保存数据库
const handleSaveDb = async () => {
  if (state.readOnly) {
    ElMessage.warning('当前展示的是在线库（只读）。请新建本地族谱或打开本地 .db 文件后再保存。')
    return
  }
  await GenealogyDB.saveFile()
}

/* ============ 发布在线库（SYNC，站长） ============ */
const publishDialogVisible = ref(false)
const pubStart = ref(1)
const pubRange = ref('all')
const publishing = ref(false)

const pubGenOptions = computed(() => {
  const rows = GenealogyDB.getAllPersons ? GenealogyDB.getAllPersons() : []
  const max = rows.reduce((m, p) => Math.max(m, +p.generation || 1), 1)
  return Array.from({ length: max }, (_, k) => k + 1)
})
/* 预设跨度覆盖到库内最大代数（不再写死到 12）；allow-create 允许手输任意正整数 */
const pubRangeOptions = computed(() => Array.from({ length: pubGenOptions.value.length }, (_, k) => k + 1))
/* 手输值校验：'all' 或正整数才合法；空串/0/负数/小数均判为非法 */
const pubRangeInvalid = computed(() => {
  if (pubRange.value === 'all') return false
  const raw = pubRange.value
  if (raw === '' || raw == null) return true
  const n = Number(raw)
  return !Number.isInteger(n) || n < 1
})
const pubEndGen = computed(() => {
  const max = pubGenOptions.value.length
  if (pubRange.value === 'all' || pubRangeInvalid.value) return max
  return Math.min(max, pubStart.value + Number(pubRange.value) - 1)
})

/* 挂载时刷新会话权限：管理员刚授予 perm.sync 后无需重新登录即可看到发布按钮 */
onMounted(() => { if (authState.token) refreshMe().catch(() => {}) })
const pubPersonCount = computed(() => {
  const rows = GenealogyDB.getAllPersons ? GenealogyDB.getAllPersons() : []
  return rows.filter(p => {
    const g = +p.generation || 1
    return g >= pubStart.value && g <= pubEndGen.value
  }).length
})

const handlePublish = async () => {
  if (!env.apiBase) {
    ElMessage.info('同步服务未配置（API_BASE），无法发布')
    return
  }
  if (!authState.token) {
    ElMessage.warning('请先登录站长账号')
    return
  }
  if (pubRangeInvalid.value) {
    ElMessage.warning('代数范围需为正整数，或选择「全部」')
    return
  }
  publishing.value = true
  try {
    /* 与 pubEndGen 完全同口径：手输跨度也要 clamp 到库内最大代数，避免子集与 URL 上报不一致 */
    const endGen = pubRange.value === 'all' ? Infinity : pubEndGen.value
    const { data, personCount } = await GenealogyDB.exportSubsetDb({ startGen: pubStart.value, endGen })
    const res = await fetch(`${env.apiBase}/api/sync/db?genStart=${pubStart.value}&genEnd=${pubEndGen.value}&personCount=${personCount}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'Authorization': 'Bearer ' + authState.token
      },
      body: data
    })
    const r = await res.json().catch(() => ({}))
    if (!res.ok) {
      ElMessage.error(r.message || '发布失败，请稍后重试')
      return
    }
    ElMessage.success(`发布成功（第 ${r.genStart || pubStart.value} ~ ${r.genEnd || '?'} 代 · ${personCount} 人 · 版本 v${r.version}）`)
    publishDialogVisible.value = false
  } catch (e) {
    ElMessage.error('发布失败：' + (e?.message || '网络异常'))
  } finally {
    publishing.value = false
  }
}

// 新建 / 另存为：选择文件夹，在其中写入 .db，并按需创建同级 photos
const handleSaveAsDb = async () => {
  if (!window.showDirectoryPicker) {
    ElMessage.error('请使用 Chrome / Edge 浏览器选择族谱文件夹')
    return
  }
  if (!GenealogyDB.getDb()) await GenealogyDB.init()

  let dirHandle
  try {
    dirHandle = await window.showDirectoryPicker()
  } catch (e) {
    if (e.name !== 'AbortError') ElMessage.error('选择文件夹失败：' + e.message)
    return
  }

  // 目标已存在时先确认覆盖
  let exists = false
  try {
    await dirHandle.getFileHandle('genealogy.db', { create: false })
    exists = true
  } catch (e) { /* 不存在 */ }
  if (exists) {
    try {
      await ElMessageBox.confirm(
        '所选文件夹内已有 genealogy.db，继续将覆盖该文件。是否继续？',
        '覆盖确认',
        { type: 'warning', confirmButtonText: '覆盖', cancelButtonText: '取消' }
      )
    } catch (e) { return }
  }

  const success = await GenealogyDB.saveToFolder(dirHandle, 'genealogy.db')
  if (!success) return
  await setLastFolder(dirHandle, 'genealogy.db')

  // 新建时提示生成 photos；已存在则不打扰
  if (!(await GenealogyDB.hasPhotosFolder())) {
    try {
      await ElMessageBox.confirm(
        '是否在该文件夹下创建 photos 子文件夹，用于存放人物照片？',
        '创建照片文件夹',
        { type: 'info', confirmButtonText: '创建', cancelButtonText: '暂不创建' }
      )
      await GenealogyDB.createPhotosDirectory()
      ElMessage.success('已创建 photos 文件夹')
    } catch (e) { /* 暂不创建 */ }
  }

  actions.setDbLoaded(true)
  actions.setDbSource(GenealogyDB.getDbSource())
  ElMessage.success('族谱已保存到所选文件夹')
  if (treeRef.value) refreshTree({ resetExpand: true })
}

/* ============ 导出备份 / 导入合并 ============ */
const backupDialogVisible = ref(false)
const backupRootId = ref(null)
const backupInfoVersion = ref(0)
const backingUp = ref(false)

const backupRootOptions = computed(() => {
  const rows = GenealogyDB.getAllPersons ? GenealogyDB.getAllPersons() : []
  return rows.map(p => ({
    value: p.id,
    label: `${p.name || '未命名'}（${p.gender === 'M' ? '男' : '女'} · 第${p.generation || 1}代）`
  }))
})

const backupRootInfo = computed(() => {
  backupInfoVersion.value
  if (!backupRootId.value || !GenealogyDB.getBranchInfo) return null
  try {
    return GenealogyDB.getBranchInfo(backupRootId.value)
  } catch (e) {
    return null
  }
})

const backupRootName = computed(() => {
  const p = backupRootOptions.value.find(x => x.value === backupRootId.value)
  return p ? p.label.replace(/（.*$/, '') : '该始祖'
})

const onBackupRootChange = () => {
  backupInfoVersion.value += 1
}

const openBackupDialog = () => {
  const rows = GenealogyDB.getAllPersons ? GenealogyDB.getAllPersons() : []
  if (!rows.length) {
    ElMessage.warning('当前族谱暂无数据可导出')
    return
  }
  const roots = GenealogyDB.getRootPersons ? GenealogyDB.getRootPersons() : []
  backupRootId.value = state.selectedPerson?.id && rows.some(p => p.id === state.selectedPerson.id)
    ? state.selectedPerson.id
    : (roots[0]?.id || rows[0].id)
  backupInfoVersion.value += 1
  backupDialogVisible.value = true
}

function localDateStamp() {
  const d = new Date()
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
}

function downloadDbBytes(data, filename) {
  const blob = new Blob([data], { type: 'application/x-sqlite3' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const handleExportBackup = async () => {
  if (!backupRootId.value) return
  backingUp.value = true
  try {
    const { data, personCount, genStart, genEnd, rootName } = await GenealogyDB.exportBranchDb({
      rootId: backupRootId.value
    })
    downloadDbBytes(data, `族谱备份_${rootName}_第${genStart}-${genEnd}代_${localDateStamp()}.db`)
    ElMessage.success(`已导出「${rootName}」分支共 ${personCount} 人（第 ${genStart} ~ ${genEnd} 代）`)
    backupDialogVisible.value = false
  } catch (e) {
    ElMessage.error('导出失败：' + (e?.message || '未知错误'))
  } finally {
    backingUp.value = false
  }
}

const importDialogVisible = ref(false)
const importInfo = ref(null)
const importBuffer = ref(null)
const importTargetId = ref(null)
const importPolicy = reactive({})
const backupBeforeMerge = ref(true)
const importing = ref(false)

const importTargetOptions = computed(() => {
  const rows = GenealogyDB.getAllPersons ? GenealogyDB.getAllPersons() : []
  return rows.map(p => ({
    value: p.id,
    label: `${p.name || '未命名'}（${p.gender === 'M' ? '男' : '女'} · 第${p.generation || 1}代）`
  }))
})

const openImportDialog = async () => {
  if (state.readOnly) {
    ElMessage.warning('当前展示的是在线库（只读）。请打开本地族谱后再导入合并。')
    return
  }
  if (!window.showOpenFilePicker) {
    ElMessage.warning('请使用 Chrome 或 Edge 浏览器（版本 86+）导入 .db 文件')
    return
  }
  try {
    const [handle] = await window.showOpenFilePicker({
      types: [{ description: 'SQLite Database', accept: { 'application/x-sqlite3': ['.db', '.sqlite'] } }],
      multiple: false
    })
    const file = await handle.getFile()
    const buffer = await file.arrayBuffer()
    const info = await GenealogyDB.inspectImportDb(buffer)
    importBuffer.value = buffer
    importInfo.value = { ...info, fileName: file.name }
    Object.keys(importPolicy).forEach(k => delete importPolicy[k])
    info.duplicates.forEach(d => { importPolicy[d.id] = 'skip' })
    importTargetId.value = null
    importDialogVisible.value = true
  } catch (e) {
    if (e?.name !== 'AbortError') {
      ElMessage.error('读取导入文件失败：' + (e?.message || '未知错误'))
    }
  }
}

const handleImportConfirm = async () => {
  if (!importTargetId.value || !importBuffer.value) return
  importing.value = true
  try {
    if (backupBeforeMerge.value) {
      const raw = GenealogyDB.getDb()
      if (!raw) throw new Error('当前族谱未加载')
      downloadDbBytes(raw.export(), `族谱完整备份_${localDateStamp()}.db`)
    }
    const result = await GenealogyDB.importAndMergeDb({
      buffer: importBuffer.value,
      targetPersonId: importTargetId.value,
      duplicatePolicy: { ...importPolicy }
    })
    await GenealogyDB.saveFile()
    importDialogVisible.value = false
    if (treeRef.value) refreshTree()
    const target = GenealogyDB.getPerson(importTargetId.value)
    if (target) actions.setSelectedPerson(target)
    const extras = []
    if (result.bookInfoFilled) extras.push(`补齐族谱信息 ${result.bookInfoFilled} 项`)
    if (result.frontMattersAdded) extras.push(`追加文页 ${result.frontMattersAdded} 篇`)
    ElMessage.success(
      `合并完成：新增 ${result.added} 人，跳过 ${result.skipped} 人，代数 ${result.genRange[0]} ~ ${result.genRange[1]}`
      + (extras.length ? `；${extras.join('，')}` : '')
    )
  } catch (e) {
    ElMessage.error('合并失败：' + (e?.message || '未知错误'))
  } finally {
    importing.value = false
  }
}

// 选择人员
const handleSelectPerson = (person) => {
  // 树节点是加载时缓存的对象，改挂父母等操作后可能过期：以库内最新数据为准
  const fresh = person && person.id ? GenealogyDB.getPerson(person.id) : null
  actions.setSelectedPerson(fresh || person)
  if (isNarrow.value) {
    // 窄屏：点人员侧滑出详情，行传拼接不默认出现（需点底部「行传」）
    bioBubbleExpanded.value = false
    if (fresh || person) openDetailDrawer()
    return
  }
  // 桌面：点开人员详情 → 自动展开行传气泡；但用户手动关闭后保持关闭，直到手动重新打开
  if ((fresh || person) && !bioBubbleManuallyClosed.value) bioBubbleExpanded.value = true
}

// 添加始祖：在在线库只读模式下 = 新建本地数据库（在线库不受影响），随后可正常录入
const handleAddFirstPerson = async () => {
  if (state.readOnly) {
    try {
      await ElMessageBox.confirm(
        '将新建一个本地数据库开始录入，当前在线库不受影响（之后可通过「另存为」保存到本地文件）。继续？',
        '新建本地数据库',
        { type: 'info', confirmButtonText: '新建并录入', cancelButtonText: '取消' }
      )
    } catch (e) {
      return
    }
    await GenealogyDB.init()
    actions.setDbLoaded(true)
    actions.setDbSource(GenealogyDB.getDbSource())
    if (treeRef.value) {
      refreshTree({ resetExpand: true })
    }
  }
  openAddPersonDialog('first')
}

// 添加配偶
const handleAddSpouse = (person) => {
  if (state.readOnly) {
    ElMessage.warning('当前展示的是在线库（只读）。请新建本地族谱或打开本地 .db 文件后再编辑。')
    return
  }
  openAddPersonDialog('spouse', person)
}

// 添加子女
const handleAddChild = (person) => {
  if (state.readOnly) {
    ElMessage.warning('当前展示的是在线库（只读）。请新建本地族谱或打开本地 .db 文件后再编辑。')
    return
  }
  openAddPersonDialog('child', person)
}

// 人员保存后
const handlePersonSaved = () => {
  if (treeRef.value) {
    refreshTree()
  }
  
  // 重新加载当前选中人员的数据（以获取最新的 photo_path 等字段）
  if (state.selectedPerson && state.selectedPerson.id) {
    const updatedPerson = GenealogyDB.getPerson(state.selectedPerson.id)
    if (updatedPerson) {
      actions.setSelectedPerson(updatedPerson)
    }
  }
}

// 人员删除后
const handlePersonDeleted = () => {
  actions.setSelectedPerson(null)
  detailDrawerOpen.value = false
  if (treeRef.value) {
    refreshTree()
  }
}

// 查看人员
const handleViewPerson = (personId) => {
  const person = GenealogyDB.getPerson(personId)
  if (person) {
    actions.setSelectedPerson(person)
  }
}

// 处理子节点重新排序
const handleReorderChildren = async (data) => {
  if (state.readOnly) {
    ElMessage.warning('当前展示的是在线库（只读）。请新建本地族谱或打开本地 .db 文件后再编辑。')
    return
  }
  const { parentId, fromIndex, toIndex } = data
  try {
    // 重排同父兄弟，并按性别重算写回 persons.排行
    GenealogyDB.reorderChildren(parentId, fromIndex, toIndex)
    await GenealogyDB.saveFile()

    // 详情面板若开着，刷新选中人以显示最新排行
    if (state.selectedPerson && state.selectedPerson.id) {
      const updated = GenealogyDB.getPerson(state.selectedPerson.id)
      if (updated) actions.setSelectedPerson(updated)
    }

    if (treeRef.value) {
      setTimeout(() => {
        refreshTree()
        ElMessage.success('排序成功')
      }, 100)
    }
  } catch (error) {
    console.error('重新排序失败:', error)
    ElMessage.error('重新排序失败: ' + error.message)
  }
}

// 干支纪年转换
const handleGanZhiConversion = () => {
  ElMessageBox.prompt('请输入日期（公历格式：YYYY-MM-DD 或 干支格式：甲子年）', '干支纪年转换', {
    confirmButtonText: '转换',
    cancelButtonText: '取消',
    inputPlaceholder: '例如：2023-01-01 或 甲子年'
  }).then(({ value }) => {
    let result = ''
    if (value.includes('-')) {
      // 公历转干支
      result = solarToGanZhi(value)
    } else {
      // 干支转公历
      result = ganZhiToSolar(value)
    }
    ElMessageBox.alert(result, '转换结果', {
      confirmButtonText: '确定'
    })
  }).catch(() => {})
}

// 公历转干支
const solarToGanZhi = (dateStr) => {
  const date = new Date(dateStr)
  if (isNaN(date.getTime())) {
    return '无效的日期格式'
  }
  
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const day = date.getDate()
  
  // 天干地支表
  const tianGan = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']
  const diZhi = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']
  
  // 计算年干支
  const yearGan = tianGan[(year - 4) % 10]
  const yearZhi = diZhi[(year - 4) % 12]
  const yearGanZhi = yearGan + yearZhi + '年'
  
  // 简单的月干支计算（实际更复杂，这里使用简化版）
  const monthGan = tianGan[((year % 10) * 2 + month) % 10]
  const monthZhi = diZhi[(month + 1) % 12]
  const monthGanZhi = monthGan + monthZhi + '月'
  
  // 简单的日干支计算（实际更复杂，这里使用简化版）
  const baseDate = new Date(year, 0, 1)
  const dayOfYear = Math.floor((date - baseDate) / (1000 * 60 * 60 * 24)) + 1
  const dayGan = tianGan[(dayOfYear + 3) % 10]
  const dayZhi = diZhi[(dayOfYear + 1) % 12]
  const dayGanZhi = dayGan + dayZhi + '日'
  
  return `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')} 对应的干支纪年为：${yearGanZhi} ${monthGanZhi} ${dayGanZhi}`
}

// 干支转公历（简化版，仅支持年份转换）
const ganZhiToSolar = (ganZhiStr) => {
  // 提取干支年份
  const yearPart = ganZhiStr.match(/([甲乙丙丁戊己庚辛壬癸])([子丑寅卯辰巳午未申酉戌亥])年/)
  if (!yearPart) {
    return '无效的干支格式'
  }
  
  const [, gan, zhi] = yearPart
  const tianGan = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']
  const diZhi = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']
  
  const ganIndex = tianGan.indexOf(gan)
  const zhiIndex = diZhi.indexOf(zhi)
  
  if (ganIndex === -1 || zhiIndex === -1) {
    return '无效的干支格式'
  }
  
  // 计算对应的公历年份（最近的）
  const currentYear = new Date().getFullYear()
  let targetYear = currentYear
  
  while (true) {
    if ((targetYear - 4) % 10 === ganIndex && (targetYear - 4) % 12 === zhiIndex) {
      break
    }
    targetYear--
    if (targetYear < 1900) {
      return '无法计算对应的公历年份'
    }
  }
  
  return `${ganZhiStr} 对应的公历年份为：${targetYear}年`
}
</script>

<style scoped>
.management-page {
  height: calc(100vh - 60px);
  display: flex;
  flex-direction: column;
  max-width: 1400px;
  margin: 0 auto;
  width: 100%;
  position: relative; /* 左下悬浮导航与行传面板的定位上下文 */
}

.publish-meta {
  margin: 0;
  font-size: 13px;
  color: #6b7280;
  line-height: 1.5;
}

.publish-error {
  color: var(--el-color-danger);
}

.import-summary {
  margin: 0 0 var(--space-3);
  padding: var(--space-2) var(--space-3);
  background: var(--color-paper);
  border: 1px solid rgba(196, 148, 100, .3);
  border-radius: 2px;
  font-size: var(--text-sm);
  line-height: 1.6;
}

.import-dups {
  margin-top: var(--space-2);
}

.import-section-title {
  margin: 0 0 var(--space-2);
  font-size: var(--text-sm);
  font-weight: 500;
}

.import-backup-check {
  margin-top: var(--space-3);
}

.page-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-4);
  padding: var(--space-4);
  background: var(--color-surface-glass);
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.toolbar-left,
.toolbar-right {
  display: flex;
  gap: var(--space-2);
}

/* 数据源标签移入族谱树标题栏，紧贴标题右侧；按钮区推到最右 */
.tree-header-extra {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-right: auto;
  flex-wrap: wrap;
}

/* 页面级左下悬浮导航：锚定视口左下角，独立于族谱树卡片悬浮；两子视图共用，切换不消失 */
.view-rail {
  position: fixed;
  left: var(--space-5);
  bottom: var(--space-5);
  z-index: 30;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.rail-btn {
  /* 三按钮统一正方形白底卡片（参考 bilibili 侧栏），两字一行竖排 */
  box-sizing: border-box;
  width: 40px;
  height: 40px;
  padding: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0;
  border: 1px solid rgba(196, 148, 100, .45);
  border-radius: 2px;
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
  box-shadow: 0 4px 16px rgba(74, 58, 38, .16), 0 1px 2px rgba(45, 58, 45, .08);
  font-size: var(--text-xs);
  line-height: 1.2;
  color: var(--color-ink-soft);
  cursor: pointer;
  transition: background 0.18s, color 0.18s, border-color 0.18s;
}

.rail-btn:hover {
  border-color: var(--color-cinnabar);
  color: var(--color-cinnabar);
}

.rail-btn.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
}

.rail-bio {
  color: var(--color-cinnabar);
  border-color: rgba(166, 58, 46, .5);
}

/* 谱首文页子视图：占满剩余高度 */
.frontmatter-view {
  flex: 1;
  min-height: 0;
  padding: var(--space-3) var(--space-4);
  box-sizing: border-box;
}

/* 常驻并排：左树（2/3）右详情（1/3）。
 * 上下留白由外层统一控制（两栏组件自身 margin 归零），保证顶部对齐、底部等高且留出呼吸距离。 */
.main-content {
  flex: 1;
  min-height: 0;
  margin: 0 !important; /* 抵消 el-row 负 gutter，避免页面横向溢出 */
  /* 左右各减 10px 抵消 el-col 的 gutter 内边距，使树/详情卡片与导航栏内容（16px）对齐 */
  padding: var(--space-3) calc(var(--space-4) - 10px) var(--space-4);
  box-sizing: border-box;
}

.main-content :deep(.el-col) {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.tree-col {
  min-width: 0;
}

.tree-wrap {
  flex: 1;
  min-height: 0;
  position: relative; /* 树内浮层定位上下文（行传气泡已移至页面级 view-rail） */
}

/* 行传对话气泡：挂在页面层，底部与悬浮导航对齐，宽度随内容自适应但受上限约束 */
.bio-bubble-panel {
  position: fixed;
  left: 76px; /* 悬浮导航（40px 宽 + 24px 左距 + 12px 间距）右侧 */
  bottom: var(--space-5); /* 底部与导航底部对齐，贴底不再悬空 */
  z-index: 29;
  width: max-content; /* 宽度随行传字数自适应 */
  min-width: 240px;
  max-width: min(460px, calc(100vw - 108px)); /* 长文折行后内部滚动，不溢出视口 */
  height: 240px; /* 固定高度，不再随内容拉长 */
  display: flex;
  flex-direction: column;
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
  border: 1px solid rgba(196, 148, 100, .45);
  border-radius: 2px;
  box-shadow: 0 8px 28px rgba(74, 58, 38, .14), 0 20px 40px -16px rgba(45, 58, 45, .28);
  overflow: visible; /* 让尖角溢出可见 */
  transform-origin: bottom left;
}

/* 对话气泡尖角：左侧小三角指向最上方的「行传」按钮（伪元素叠加描边与填充） */
.bio-bubble-panel::before,
.bio-bubble-panel::after {
  content: "";
  position: absolute;
  right: 100%;
  bottom: 110px; /* 对齐导航顶部行传按钮的中心高度（按钮变 40px 后下移） */
  border-style: solid;
  border-width: 8px 9px 8px 0;
}
.bio-bubble-panel::before {
  border-color: transparent rgba(196, 148, 100, .45) transparent transparent;
}
.bio-bubble-panel::after {
  border-color: transparent var(--color-paper) transparent transparent;
  transform: translateX(1px);
}

.bio-bubble-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
  border-bottom: 1px solid rgba(196, 148, 100, .28);
  border-radius: 2px 2px 0 0;
  flex-shrink: 0;
}

.bio-bubble-title {
  font-size: var(--text-xs);
  font-weight: 600;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  color: var(--color-ink);
}

/* 标题前一枚朱砂小印点，与弹窗标题呼应 */
.bio-bubble-title::before {
  content: "";
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 8px;
  background: var(--color-cinnabar);
  border-radius: 1px;
  vertical-align: 1px;
}

.bio-bubble-close {
  border: none;
  background: none;
  font-size: var(--text-lg);
  line-height: 1;
  color: var(--color-ink-muted);
  cursor: pointer;
  padding: 0 2px;
}

.bio-bubble-close:hover {
  color: var(--color-cinnabar);
}

.bio-bubble-body {
  flex: 1;
  min-height: 0; /* flex 子项允许收缩，固定高度下 overflow 才能滚动 */
  padding: var(--space-3);
  overflow-y: auto;
}

.bio-bubble-text {
  margin: 0;
  font-size: var(--text-sm);
  line-height: 1.9;
  color: var(--color-ink);
  text-align: justify;
  word-break: break-word;
  white-space: pre-wrap;
}

.bio-bubble-empty {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-neutral-400);
}

/* 展开/收起动画：从左下导航尖角处放大成对话气泡 */
.bubble-enter-active {
  transition: opacity 0.24s ease, transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.bubble-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.bubble-enter-from,
.bubble-leave-to {
  opacity: 0;
  transform: scale(0.7);
}

.tree-wrap :deep(.genealogy-tree) {
  height: 100%;
  margin-top: 0; /* 顶部间距由 .main-content 统一给 */
}

.detail-col {
  min-width: 0;
}

.detail-col :deep(.person-editor) {
  height: 100%;
  margin-top: 0; /* 顶部间距由 .main-content 统一给 */
}

/* 窄屏：侧滑抽屉模式 —— 族谱树占满整幅，人员详情由右侧滑出，行传拼接按需点击 */
@media (max-width: 900px) {
  .main-content :deep(.el-col) {
    height: 100%;
    flex: 0 0 100%;
    max-width: 100%;
  }
  .tree-col {
    height: 100%;
  }
  .tree-wrap {
    height: 100%;
    flex: 1;
  }
  /* 人员详情抽屉：脱离文档流，默认收在视口右侧之外；点人员侧滑出现 */
  .detail-col {
    position: fixed;
    top: 60px; /* 顶栏高度 */
    right: 0;
    bottom: 0;
    z-index: 40;
    width: min(88vw, 420px);
    max-width: min(88vw, 420px);
    height: auto;
    padding: var(--space-2) var(--space-2) calc(var(--space-3) + env(safe-area-inset-bottom));
    box-sizing: border-box;
    background-color: var(--color-paper);
    background-image: var(--xuan-fiber);
    background-blend-mode: multiply;
    border-left: 1px solid rgba(196, 148, 100, .45);
    box-shadow: -10px 0 32px rgba(45, 58, 45, .22);
    transform: translateX(105%);
    visibility: hidden;
    pointer-events: none;
    transition: transform .28s cubic-bezier(.2, .8, .2, 1), visibility .28s;
  }
  .detail-col.is-open {
    transform: translateX(0);
    visibility: visible;
    pointer-events: auto;
  }
  .detail-col :deep(.person-editor) {
    height: 100%;
    overflow-y: auto;
    margin-top: 0;
  }
  /* 抽屉背后的空白遮罩：点击即收起 */
  .detail-backdrop {
    position: fixed;
    inset: 60px 0 0 0;
    z-index: 35;
    background: rgba(45, 58, 45, .34);
  }
  /* 窄屏气泡收窄，避免与悬浮导航及右边界冲突 */
  .bio-bubble-panel {
    left: 72px;
    max-width: calc(100vw - 92px);
  }
}

/* 手机端查谱：悬浮导航改底部工具条，行传气泡改底部抽屉，不再遮挡树区 */
@media (max-width: 640px) {
  .management-page {
    padding-bottom: 72px; /* 给底部工具条留位 */
  }
  .view-rail {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    flex-direction: row;
    justify-content: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3) calc(var(--space-2) + env(safe-area-inset-bottom));
    background-color: var(--color-paper);
    background-image: var(--xuan-fiber);
    background-blend-mode: multiply;
    border-top: 1px solid rgba(196, 148, 100, .35);
    box-shadow: 0 -2px 12px rgba(74, 58, 38, .1);
    z-index: 30;
  }
  .rail-btn {
    width: auto;
    height: 44px;
    padding: 0 var(--space-4);
    flex-direction: row;
    gap: 4px;
    font-size: var(--text-sm);
  }
  .bio-bubble-panel {
    position: fixed;
    left: var(--space-2);
    right: var(--space-2);
    bottom: calc(66px + env(safe-area-inset-bottom));
    width: auto;
    min-width: 0;
    max-width: none;
    height: min(46vh, 320px);
    border-radius: 2px;
    box-shadow: 0 -6px 24px rgba(74, 58, 38, .18);
  }
  .bio-bubble-panel::before,
  .bio-bubble-panel::after { display: none; } /* 底部抽屉不再需要尖角 */
  .bio-bubble-head { border-radius: 2px 2px 0 0; }
  .bio-bubble-close { font-size: 24px; padding: 0 6px; }
}

.empty-actions {
  display: flex;
  gap: var(--space-3);
  margin-top: var(--space-4);
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}

.add-person-tip {
  margin: var(--space-1) 0 0;
  font-size: var(--text-xs);
  line-height: 1.6;
  color: var(--color-neutral-500);
}

/* 打开方式二选一卡片 */
.open-source-options {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.open-source-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  width: 100%;
  padding: var(--space-4);
  border: 1px solid rgba(196, 148, 100, .4);
  border-radius: 2px;
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
  text-align: left;
  cursor: pointer;
  transition: border-color .15s, background .15s;
  font-family: inherit;
}
.open-source-card:hover {
  border-color: var(--color-cinnabar);
  background: rgba(196, 148, 100, .12);
}
.open-source-card strong {
  font-size: var(--text-base, 14px);
  color: var(--color-ink, #2b3a33);
}
.open-source-card span {
  font-size: var(--text-sm, 13px);
  color: var(--color-primary);
  word-break: break-all;
}
.open-source-card em {
  font-size: var(--text-xs, 12px);
  font-style: normal;
  color: var(--color-neutral-500, #8a9490);
}
</style>
