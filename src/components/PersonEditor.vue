<template>
  <div class="person-editor">
    <div class="editor-header">
      <h3 class="section-title">人员信息</h3>
      <div class="header-actions" v-if="person && !readOnly">
        <el-button type="primary" @click="handleSave" :loading="saving">保存</el-button>
        <el-button type="danger" @click="handleDelete" :disabled="!person.id">删除</el-button>
      </div>
    </div>
    
    <el-form
      v-if="person"
      ref="formRef"
      :model="form"
      :rules="rules"
      label-width="120px"
      class="editor-form"
    >
      <!-- 基本信息 -->
      <div class="section-header">
        <h4 class="form-section-title">基本信息</h4>
        <el-button size="small" @click="showZibeiManager = true">
          字辈管理
        </el-button>
      </div>

      <!-- 照片上传区域 -->
      <el-form-item label="照片">
        <div class="photo-upload-area">
          <div class="photo-container">
            <img v-if="photoUrl" :src="photoUrl" class="photo-preview" @click="handleViewOriginal" />
            <div v-else class="photo-placeholder" @click="handleUploadPhoto">
              <el-icon :size="48"><User /></el-icon>
              <span>点击上传照片</span>
            </div>
            <div v-if="photoUrl" class="photo-viewer-hint" @click.stop="handleReplacePhoto">点我替换照片</div>
          </div>
          <input
            ref="photoInputRef"
            type="file"
            accept="image/*"
            style="display: none"
            @change="handlePhotoChange"
          />
        </div>
      </el-form-item>

      <el-form-item label="姓名" prop="name">
        <el-input v-model="form.name" placeholder="请输入姓名" />
      </el-form-item>
      
      <el-form-item label="性别" prop="gender">
        <el-radio-group v-model="form.gender">
          <el-radio label="M">男</el-radio>
          <el-radio label="F">女</el-radio>
        </el-radio-group>
      </el-form-item>
      
      <el-form-item label="世代" prop="generation">
        <el-input-number v-model="form.generation" :min="1" :max="50" />
      </el-form-item>
      
      <el-form-item label="字辈/排行">
        <div class="zibei-paihing-row">
          <el-select
            v-model="form.zibei"
            placeholder="请选择字辈"
            clearable
            filterable
            allow-create
            default-first-option
          >
            <el-option
              v-for="item in zibeiOptions"
              :key="item.id"
              :label="item.name"
              :value="item.name"
            />
          </el-select>
          <el-input v-model="form.排行" placeholder="如：长子、次子、长女等" />
        </div>
      </el-form-item>
      
      <el-form-item label="字号">
        <div class="public-row">
         <el-input v-model="form.zi" placeholder="请输入字" />
         <el-input v-model="form.hao" placeholder="请输入号" />
        </div>
      </el-form-item>      
      
      <!-- 出生日期信息 -->
      <h4 class="form-section-title">生卒信息</h4>
      <el-form-item label="生卒日期">
        <div class="public-row">
          <el-input v-model="form.birth_date" placeholder="出生日期" />
          <el-input v-model="form.death_date" placeholder="逝世日期" />
        </div>
      </el-form-item>
      
      <el-form-item label="享年">
        <el-input-number v-model="form.age_at_death" :min="0" :max="150" placeholder="请输入享年" />
      </el-form-item>
      
      <el-form-item label="墓地地址">
        <div class="tomb-address-row">
          <el-input v-model="form.tomb_address" placeholder="请输入墓地详细地址" />
          <el-button
            class="geocode-btn"
            @click="handleGeocode"
            :loading="geocoding"
            :disabled="!form.tomb_address"
          >
            自动定位
          </el-button>
        </div>
        <div v-if="form.tomb_lng && form.tomb_lat" class="coord-hint">
          坐标: {{ form.tomb_lng.toFixed(6) }}, {{ form.tomb_lat.toFixed(6) }}
        </div>
      </el-form-item>
      
      <!-- 家庭关系 -->
      <h4 class="form-section-title">家庭关系</h4>
      <el-form-item label="父母">
        <div class="public-row">
          <el-input v-model="form.father_name" placeholder="父亲姓名" :disabled="true" />
          <el-input type="hidden" v-model="form.father_id" />
          <el-input v-model="form.mother_name" placeholder="母亲姓名" :disabled="true" />
          <el-input type="hidden" v-model="form.mother_id" />
        </div>
      </el-form-item>

      <el-form-item label="本生父">
        <el-select
          v-model="form.bf_id"
          class="bf-jt-select"
          filterable
          clearable
          placeholder="出继者选择本生父（嗣父填上方父亲）"
        >
          <el-option v-for="p in malePersonOptions" :key="p.id" :label="personOptionLabel(p)" :value="p.id" />
        </el-select>
      </el-form-item>

      <el-form-item label="兼祧">
        <el-select
          v-model="form.jt_id"
          class="bf-jt-select"
          filterable
          clearable
          placeholder="兼祧对象（被兼祧之伯/叔）"
        >
          <el-option v-for="p in malePersonOptions" :key="p.id" :label="personOptionLabel(p)" :value="p.id" />
        </el-select>
      </el-form-item>

      <el-form-item label="与上称谓">
        <el-select v-model="form.parent_relationship" placeholder="请选择称谓">
          <el-option label="嗣子" value="嗣子" />
          <el-option label="继子" value="继子" />
          <el-option label="继女" value="继女" />
          <el-option label="养子" value="养子" />
          <el-option label="养女" value="养女" />
          <el-option label="祧子" value="祧子" />
        </el-select>
      </el-form-item>
      
      <el-form-item label="家庭关系">
        <el-select v-model="form.family_relationship" placeholder="请选择家庭关系">
          <el-option label="入继" value="入继" />
          <el-option label="出继" value="出继" />
          <el-option label="入养" value="入养" />
          <el-option label="出养" value="出养" />
          <el-option label="入嗣" value="入嗣" />
          <el-option label="出嗣" value="出嗣" />
          <el-option label="入祧" value="入祧" />
          <el-option label="出祧" value="出祧" />
          <el-option label="入赘" value="入赘" />
          <el-option label="出赘" value="出赘" />
        </el-select>
      </el-form-item>
      
      <!-- 职业成就 -->
      <h4 class="form-section-title">职业成就</h4>
      <el-form-item label="职业/官职">
        <div class="public-row">
          <el-input v-model="form.occupation" placeholder="请输入职业" />
          <el-input v-model="form.official_title" placeholder="请输入官职" />
        </div>
      </el-form-item>      
      
      <el-form-item label="学历">
        <el-input v-model="form.education" placeholder="请输入学历" />
      </el-form-item>
      
      <el-form-item label="主要成就">
        <el-input
          v-model="form.achievements"
          type="textarea"
          :rows="3"
          placeholder="请输入主要成就"
        />
      </el-form-item>
      
      <el-form-item label="历史评价">
        <el-input
          v-model="form.evaluation"
          type="textarea"
          :rows="3"
          placeholder="请输入历史评价"
        />
      </el-form-item>
      
      <!-- 个人简介 -->
      <h4 class="form-section-title">个人简介</h4>
      <el-form-item label="生平事迹">
        <el-input
          v-model="form.bio"
          type="textarea"
          :rows="6"
          placeholder="请输入个人简介、生平事迹等"
        />
      </el-form-item>
      

    </el-form>

    <el-empty v-else description="请选择或添加人员" />

    <!-- 字辈管理对话框 -->
    <ZibeiManager v-model="showZibeiManager" @saved="handleZibeiSaved" />

    <!-- 原图查看对话框 -->
    <el-dialog v-model="viewOriginalDialogVisible" title="原图" width="60%">
      <div class="original-photo-container">
        <img v-if="originalPhotoUrl" :src="originalPhotoUrl" class="original-photo" />
      </div>
    </el-dialog>

    <!-- 配偶列表 -->
    <div class="spouses-section" v-if="person && person.id">
      <h4 class="subsection-title">配偶信息</h4>
      <div class="spouses-list">
        <div v-for="(spouse, index) in spouses" :key="spouse.id" class="spouse-item">
          <el-tag size="large">{{ spouse.marriage_order === 1 ? '原配' : `继配${spouse.marriage_order}` }}</el-tag>
          <span class="spouse-name">{{ spouse.name }}</span>
          <el-button size="small" @click="viewPerson(spouse.id)">查看</el-button>
        </div>
      </div>
    </div>
    
    <!-- 子女列表 -->
    <div class="children-section" v-if="person && person.id">
      <h4 class="subsection-title">子女信息</h4>
      <div class="children-list">
        <div v-for="child in children" :key="child.id" class="child-item">
          <el-icon :class="child.gender">
            <Male v-if="child.gender === 'M'" />
            <Female v-else />
          </el-icon>
          <span class="child-name">{{ child.name }}</span>
          <el-button size="small" @click="viewPerson(child.id)">查看</el-button>
        </div>
        <el-empty v-if="children.length === 0" description="暂无子女" :image-size="60" />
      </div>
      
      <!-- 可能的子女选择（仅女性配偶） -->
      <div class="possible-children-section" v-if="form.gender === 'F' && showChildSelection">
        <h5 class="possible-children-title">添加子女</h5>
        <div class="possible-children-list">
          <div v-for="child in possibleChildren" :key="child.id" class="possible-child-item">
            <el-icon :class="child.gender">
              <Male v-if="child.gender === 'M'" />
              <Female v-else />
            </el-icon>
            <span class="child-name">{{ child.name }}</span>
            <el-button size="small" type="primary" @click="addChildToMother(child.id)">添加为子女</el-button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch, computed, inject, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { User, Male, Female } from '@element-plus/icons-vue'
import { GenealogyDB } from '../utils/db'
import { geocodeAddress } from '../utils/amap'
import ZibeiManager from './ZibeiManager.vue'

const props = defineProps({
  person: {
    type: Object,
    default: null
  }
})

const emit = defineEmits(['saved', 'deleted', 'view-person'])

const { state: storeState } = inject('store')
const readOnly = computed(() => storeState.readOnly)

const formRef = ref(null)
const saving = ref(false)
const geocoding = ref(false)
const photoInputRef = ref(null)
const photoUrl = ref('')

const form = reactive({
  name: '',
  gender: 'M',
  generation: 1,
  birth_date: null,
  death_date: null,
  age_at_death: null,
  zibei: '',
  tomb_address: '',
  tomb_lng: null,
  tomb_lat: null,
  zi: '',
  hao: '',
  排行: '',
  father_id: '',
  father_name: '',
  mother_id: '',
  mother_name: '',
  bf_id: '',
  jt_id: '',
  parent_relationship: '',
  family_relationship: '',
  occupation: '',
  official_title: '',
  education: '',
  achievements: '',
  evaluation: '',
  bio: '',
  photo_path: ''
})

const rules = {
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  gender: [{ required: true, message: '请选择性别', trigger: 'change' }]
}

const spouses = ref([])
const children = ref([])
const possibleChildren = ref([])
const showChildSelection = ref(false)
const showZibeiManager = ref(false)
const zibeiOptions = ref([])
const allMalePersons = ref([])

// 加载字辈列表
const loadZibeiOptions = () => {
  zibeiOptions.value = GenealogyDB.getZibeiList()
}

// 加载男性人员（本生父/兼祧选择器候选）
const loadPersonOptions = () => {
  allMalePersons.value = GenealogyDB.getAllPersons().filter(p => p.gender === 'M')
}

// 本生父/兼祧候选（排除本人）
const malePersonOptions = computed(() =>
  allMalePersons.value.filter(p => p.id !== props.person?.id)
)

const personOptionLabel = (p) => `${p.name}（${p.generation || '?'}世）`

// 字辈保存后回调
const handleZibeiSaved = () => {
  loadZibeiOptions()
}

// 加载相关人员
const loadRelatedPersons = (personId) => {
  spouses.value = GenealogyDB.getSpouses(personId)
  children.value = GenealogyDB.getChildren(personId)
  
  // 对于女性，获取可能的子女（配偶的子女但还不是她的子女）
  if (form.gender === 'F') {
    loadPossibleChildren(personId)
  } else {
    possibleChildren.value = []
    showChildSelection.value = false
  }
}

// 加载可能的子女（用于女性配偶）
const loadPossibleChildren = (personId) => {
  // 获取配偶（应该是男性）
  const spouse = spouses.value.find(s => s.gender === 'M')
  if (spouse) {
    // 获取配偶的所有子女
    const spouseChildren = GenealogyDB.getChildren(spouse.id)
    // 获取当前女性已经是母亲的子女
    const currentChildren = children.value.map(c => c.id)
    // 过滤出可能的子女（配偶的子女但还不是她的子女）
    possibleChildren.value = spouseChildren.filter(child => !currentChildren.includes(child.id))
    showChildSelection.value = possibleChildren.value.length > 0
  } else {
    possibleChildren.value = []
    showChildSelection.value = false
  }
}

// 重置表单
const resetForm = () => {
  Object.assign(form, {
    name: '',
    gender: 'M',
    generation: 1,
    birth_date: null,
    death_date: null,
    age_at_death: null,
    zibei: '',
    tomb_address: '',
    tomb_lng: null,
    tomb_lat: null,
    zi: '',
    hao: '',
    排行: '',
    father_id: '',
    father_name: '',
    mother_id: '',
    mother_name: '',
    bf_id: '',
    jt_id: '',
    parent_relationship: '',
    family_relationship: '',
    occupation: '',
    official_title: '',
    education: '',
    achievements: '',
    evaluation: '',
    bio: ''
  })
  spouses.value = []
  children.value = []
  photoUrl.value = ''
}

// 根据ID获取人员名称
const getPersonNameById = (personId) => {
  if (!personId) return ''
  const person = GenealogyDB.getPerson(personId)
  return person ? person.name : ''
}

// 处理上传照片
const handleUploadPhoto = () => {
  photoInputRef.value?.click()
}

// 处理替换照片
const handleReplacePhoto = () => {
  photoInputRef.value?.click()
}

// 查看原图
const viewOriginalDialogVisible = ref(false)
const originalPhotoUrl = ref('')

const handleViewOriginal = async () => {
  if (!form.photo_path) return

  try {
    // 从缩略图路径推导原图路径
    const originalPath = form.photo_path.replace('_thumb.jpg', '_original.jpg')
    // 从文件系统获取原图
    const photoData = await GenealogyDB.getPhoto(originalPath)
    if (photoData) {
      originalPhotoUrl.value = photoData
      viewOriginalDialogVisible.value = true
    } else {
      ElMessage.error('未找到原图')
    }
  } catch (error) {
    console.error('获取原图失败:', error)
    ElMessage.error('获取原图失败')
  }
}

// 处理照片变化
const handlePhotoChange = async (event) => {
  const file = event.target.files[0]
  if (!file) return

  // 验证文件类型
  if (!file.type.startsWith('image/')) {
    ElMessage.error('请选择图片文件')
    return
  }

  // 验证文件大小（最大10MB）
  if (file.size > 10 * 1024 * 1024) {
    ElMessage.error('图片大小不能超过10MB')
    return
  }

  // 检查照片目录是否已设置
  if (!GenealogyDB.hasPhotosDirectory()) {
    ElMessage.error('请先设置照片存储目录。请重新打开数据库文件并选择照片目录。')
    return
  }

  try {
    // 保存旧照片路径，以便后续删除
    const oldPhotoPath = form.photo_path

    // 读取原始图片
    const originalUrl = URL.createObjectURL(file)

    // 生成缩略图（1寸照片标准：25mm x 35mm，约 295 x 413 像素）
    const thumbnailUrl = await generateThumbnail(originalUrl, 295, 413)

    // 生成文件名
    const safeName = form.name || '未命名'
    const timestamp = Date.now()

    // 保存到文件系统
    const savedPaths = await savePhotoToDb(file, thumbnailUrl, safeName, timestamp)

    // 删除旧照片（如果存在）
    if (oldPhotoPath) {
      try {
        // 删除旧缩略图
        await GenealogyDB.deletePhoto(oldPhotoPath)
        // 删除旧原图
        const oldOriginalPath = oldPhotoPath.replace('_thumb.jpg', '_original.jpg')
        await GenealogyDB.deletePhoto(oldOriginalPath)
      } catch (e) {
        console.error('删除旧照片失败:', e)
      }
    }

    // 更新表单数据
    form.photo_path = savedPaths.thumbnail

    // 创建用于显示的 URL
    photoUrl.value = thumbnailUrl

    ElMessage.success('照片上传成功')

    // 清理原始文件的 URL
    URL.revokeObjectURL(originalUrl)
  } catch (error) {
    console.error('照片处理失败:', error)
    ElMessage.error('照片处理失败: ' + error.message)
  }

  // 清空input，允许重复选择同一文件
  event.target.value = ''
}

// 生成缩略图
const generateThumbnail = (imageUrl, width, height) => {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')

      // 使用白色背景
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, width, height)

      // 计算缩放比例，保持居中
      const scale = Math.min(width / img.width, height / img.height)
      const x = (width - img.width * scale) / 2
      const y = (height - img.height * scale) / 2

      ctx.drawImage(img, x, y, img.width * scale, img.height * scale)
      resolve(canvas.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = reject
    img.src = imageUrl
  })
}

// 保存照片到文件系统或IndexedDB
const savePhotoToDb = async (originalFile, thumbnailDataUrl, personName, timestamp) => {
  try {
    // 读取原图为 base64
    const originalReader = new FileReader()
    const originalBase64 = await new Promise((resolve, reject) => {
      originalReader.onload = (e) => resolve(e.target.result)
      originalReader.onerror = reject
      originalReader.readAsDataURL(originalFile)
    })

    // 生成文件名
    const safeName = personName.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_')
    const originalFileName = `${safeName}_${timestamp}_original.jpg`
    const thumbnailFileName = `${safeName}_${timestamp}_thumb.jpg`

    // 保存到文件系统或IndexedDB
    await GenealogyDB.savePhoto(originalFileName, originalBase64, personName)
    await GenealogyDB.savePhoto(thumbnailFileName, thumbnailDataUrl, personName)

    return {
      original: `photos/${safeName}/${originalFileName}`,
      thumbnail: `photos/${safeName}/${thumbnailFileName}`
    }
  } catch (error) {
    console.error('保存照片失败:', error)
    throw error
  }
}

// 监听人员变化
watch(() => props.person, async (newPerson) => {
  // 加载字辈选项
  loadZibeiOptions()
  // 加载本生父/兼祧候选
  loadPersonOptions()

  if (newPerson) {
    // 自动填充父亲ID和名称（从树状结构的父级获取）
    let fatherId = newPerson.father_id || ''
    let fatherName = ''
    if (!fatherId && newPerson.parent) {
      fatherId = newPerson.parent.id
      fatherName = newPerson.parent.name
    } else if (fatherId) {
      fatherName = getPersonNameById(fatherId)
    }
    
    // 获取母亲ID和名称
    let motherId = newPerson.mother_id || ''
    let motherName = ''
    if (motherId) {
      motherName = getPersonNameById(motherId)
    } else {
      // 尝试从数据库中获取母亲信息
      const parents = GenealogyDB.getParents(newPerson.id)
      const mother = parents.find(p => p.relation_type === 'mother')
      if (mother) {
        motherId = mother.id
        motherName = mother.name
      }
    }
    
    // 自动计算排行（基于在父节点中的顺序）
    let rankOrder = newPerson.排行 || ''
    if (!rankOrder && newPerson.id) {
      const rank = GenealogyDB.getChildRankInParent(newPerson.id)
      if (rank) {
        // 根据性别生成排行文字
        const gender = newPerson.gender || 'M'
        if (gender === 'M') {
          const rankTexts = ['长子', '次子', '三子', '四子', '五子', '六子', '七子', '八子', '九子', '十子']
          rankOrder = rankTexts[rank - 1] || `第${rank}子`
        } else {
          const rankTexts = ['长女', '次女', '三女', '四女', '五女', '六女', '七女', '八女', '九女', '十女']
          rankOrder = rankTexts[rank - 1] || `第${rank}女`
        }
      }
    }
    
    Object.assign(form, {
      name: newPerson.name || '',
      gender: newPerson.gender || 'M',
      generation: newPerson.generation || 1,
      birth_date: newPerson.birth_date || null,
      death_date: newPerson.death_date || null,
      age_at_death: newPerson.age_at_death || null,
      zibei: newPerson.zibei || '',
      tomb_address: newPerson.tomb_address || '',
      tomb_lng: newPerson.tomb_lng || null,
      tomb_lat: newPerson.tomb_lat || null,
      zi: newPerson.zi || '',
      hao: newPerson.hao || '',
      排行: rankOrder,
      father_id: fatherId,
      father_name: fatherName,
      mother_id: motherId,
      mother_name: motherName,
      bf_id: newPerson.bf_id || '',
      jt_id: newPerson.jt_id || '',
      parent_relationship: newPerson.parent_relationship || '',
      family_relationship: newPerson.family_relationship || '',
      occupation: newPerson.occupation || '',
      official_title: newPerson.official_title || '',
      education: newPerson.education || '',
      achievements: newPerson.achievements || '',
      evaluation: newPerson.evaluation || '',
      bio: newPerson.bio || '',
      photo_path: newPerson.photo_path || ''
    })
    
    // 加载照片
    if (newPerson.photo_path) {
      // 从数据库获取照片数据（异步）
      try {
        const photoData = await GenealogyDB.getPhoto(newPerson.photo_path)
        if (photoData) {
          photoUrl.value = photoData
        } else {
          photoUrl.value = ''
        }
      } catch (e) {
        console.error('加载照片失败:', e)
        photoUrl.value = ''
      }
    } else {
      photoUrl.value = ''
    }
    
    // 加载配偶和子女
    loadRelatedPersons(newPerson.id)
  } else {
    resetForm()
  }
}, { immediate: true, deep: true })

// 保存
const handleGeocode = async () => {
  if (!form.tomb_address) {
    ElMessage.warning('请先输入墓地地址')
    return
  }

  geocoding.value = true
  try {
    const result = await geocodeAddress(form.tomb_address)
    form.tomb_lng = result.lng
    form.tomb_lat = result.lat
    ElMessage.success('地址解析成功')
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    geocoding.value = false
  }
}

const handleSave = async () => {
  if (!formRef.value) return
  if (readOnly.value) {
    ElMessage.warning('当前展示的是在线库（只读）。请新建本地族谱或打开本地 .db 文件后再编辑。')
    return
  }

  await formRef.value.validate(async (valid) => {
    if (!valid) return
    
    saving.value = true
    try {
      // 清理表单数据，将 undefined 转为 null
      const cleanData = {}
      for (const key in form) {
        cleanData[key] = form[key] === undefined ? null : form[key]
      }
      
      if (props.person && props.person.id) {
        // 更新
        GenealogyDB.updatePerson(props.person.id, cleanData)
        // 实时保存到数据库
        await GenealogyDB.saveFile()
      } else {
        // 新增
        const newId = GenealogyDB.addPerson(cleanData)
        cleanData.id = newId
        // 实时保存到数据库
        await GenealogyDB.saveFile()
      }
      
      emit('saved')
    } catch (error) {
      console.error('保存失败:', error)
      ElMessage.error('保存失败: ' + error.message)
    } finally {
      saving.value = false
    }
  })
}

// 删除
const handleDelete = async () => {
  if (!props.person || !props.person.id) return
  if (readOnly.value) {
    ElMessage.warning('当前展示的是在线库（只读）。请新建本地族谱或打开本地 .db 文件后再编辑。')
    return
  }

  try {
    // 第一步：确认是否要删除
    await ElMessageBox.confirm('确定要删除此人吗？这将同时删除相关的婚姻和亲子关系。', '警告', {
      type: 'warning'
    })
    
    // 第二步：要求输入"确认删除"进行二次确认
    const { value: confirmText } = await ElMessageBox.prompt(
      '请输入"确认删除"以完成删除操作', 
      '二次确认', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        inputPattern: /^确认删除$/, // 只允许输入"确认删除"
        inputErrorMessage: '请输入正确的确认文本'
      }
    )
    
    // 执行删除操作
    GenealogyDB.deletePerson(props.person.id)
    // 实时保存到数据库
    try {
      await GenealogyDB.saveFile()
      emit('deleted')
    } catch (error) {
      console.error('保存失败:', error)
      ElMessage.error('保存失败: ' + error.message)
    }
  } catch (error) {
    // 用户取消或输入错误
  }
}

// 查看人员
const viewPerson = (personId) => {
  emit('view-person', personId)
}

// 为女性配偶添加子女
const addChildToMother = async (childId) => {
  try {
    if (readOnly.value) {
      ElMessage.warning('当前展示的是在线库（只读）。请新建本地族谱或打开本地 .db 文件后再编辑。')
      return
    }
    // 添加亲子关系（母亲）
    GenealogyDB.addParentChild(props.person.id, childId, 'mother')
    // 同步写 persons.mother_id（与 parent_child 双轨保持一致）
    const child = GenealogyDB.getPerson(childId)
    if (child) {
      GenealogyDB.updatePerson(childId, { ...child, mother_id: props.person.id })
    }
    // 实时保存到数据库
    await GenealogyDB.saveFile()
    // 重新加载相关人员
    loadRelatedPersons(props.person.id)
    ElMessage.success('添加子女成功')
  } catch (error) {
    console.error('添加子女失败:', error)
    ElMessage.error('添加子女失败: ' + error.message)
  }
}
</script>

<style scoped>
.person-editor {
  background: white;
  border-radius: 8px;
  padding: var(--space-4);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  height: 100%;
  overflow-y: auto;
  margin-top: var(--space-3);
}

.editor-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-4);
  padding-bottom: var(--space-3);
  border-bottom: 2px solid var(--color-primary);
}

.section-title {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-neutral-900);
}

.editor-form {
  max-width: 600px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: var(--space-4) 0 var(--space-2) 0;
  padding-bottom: var(--space-1);
  border-bottom: 1px solid var(--color-neutral-200);
}

.section-header .form-section-title {
  margin: 0;
  border-bottom: none;
  padding-bottom: 0;
}

.form-section-title {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-primary);
  margin: var(--space-4) 0 var(--space-2) 0;
  padding-bottom: var(--space-1);
  border-bottom: 1px solid var(--color-neutral-200);
}

.spouses-section,
.children-section {
  margin-top: var(--space-5);
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-neutral-200);
}

.photo-upload-area {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
}

.photo-container {
  position: relative;
  width: 147px;
  height: 197px;
  border: 2px dashed var(--color-neutral-300);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  overflow: hidden;
  background-color: var(--color-neutral-50);
  transition: border-color 0.3s;
}

.photo-container:hover {
  border-color: var(--color-primary);
}

.photo-preview {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.photo-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--color-neutral-400);
  gap: var(--space-2);
}

.photo-placeholder span {
  font-size: var(--text-sm);
}

.photo-viewer-hint {
  display: none;
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: rgba(0, 0, 0, 0.6);
  color: white;
  text-align: center;
  font-size: var(--text-xs);
  padding: var(--space-1);
}

.photo-container:hover .photo-viewer-hint {
  display: block;
}

.photo-tip {
  font-size: var(--text-xs);
  color: var(--color-neutral-500);
}

.original-photo-container {
  display: flex;
  justify-content: center;
  align-items: center;
  max-height: 70vh;
  overflow: auto;
}

.original-photo {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.subsection-title {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-neutral-900);
  margin-bottom: var(--space-3);
}

.spouses-list,
.children-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.spouse-item,
.child-item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2);
  background: var(--color-neutral-100);
  border-radius: 6px;
}

.spouse-name,
.child-name {
  flex: 1;
  font-size: var(--text-sm);
}

.possible-children-section {
  margin-top: var(--space-4);
  padding-top: var(--space-3);
  border-top: 1px dashed var(--color-neutral-300);
}

.possible-children-title {
  font-size: var(--text-sm);
  color: var(--color-neutral-600);
  margin-bottom: var(--space-2);
}

.possible-children-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.possible-child-item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2);
  background: var(--color-neutral-50);
  border-radius: 6px;
  border: 1px solid var(--color-neutral-200);
}

.possible-child-item .child-name {
  flex: 1;
}

.el-icon.M {
  color: var(--color-primary);
}

.el-icon.F {
  color: var(--color-pink);
}

.tomb-address-row {
  display: flex;
  gap: var(--space-2);
  align-items: center;
}

.tomb-address-row .el-input {
  flex: 1;
}

.public-row {
  display: flex;
  gap: var(--space-1);
}

.public-row .el-input {
  flex: 1;
}

.bf-jt-select {
  width: 100%;
}

.zibei-paihing-row {
  display: flex;
  gap: var(--space-2);
}

.zibei-paihing-row .el-select,
.zibei-paihing-row .el-input {
  flex: 1;
}

.geocode-btn {
  flex-shrink: 0;
}

.coord-hint {
  font-size: var(--text-sm);
  color: #6b7280;
  margin-top: var(--space-1);
}
</style>