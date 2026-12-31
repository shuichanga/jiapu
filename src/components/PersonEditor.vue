<template>
  <div class="person-editor">
    <div class="editor-header">
      <h3 class="section-title">人员信息<span v-if="person" class="header-person"> · {{ person.name }}</span></h3>
      <div class="header-right">
        <div class="header-actions" v-if="person && !readOnly">
          <el-button type="primary" size="small" @click="handleSave" :loading="saving">保存</el-button>
          <el-button type="danger" size="small" plain @click="handleDelete" :disabled="!person.id">删除</el-button>
        </div>
        <span v-else-if="readOnly" class="readonly-badge">只读</span>
        <button
          v-if="closable"
          type="button"
          class="drawer-close-btn"
          aria-label="收起人员信息"
          @click="$emit('close')"
        >收起</button>
      </div>
    </div>

    <template v-if="person">
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        class="editor-form"
      >
        <!-- ① 基本信息 -->
        <section class="editor-group" id="grp-basic" :class="{ open: openGroups.basic }">
          <button type="button" class="group-header" :aria-expanded="openGroups.basic" @click="toggleGroup('basic')">
            <span class="group-title">基本信息</span>
            <el-icon class="group-arrow"><ArrowDown /></el-icon>
          </button>
          <div class="group-body" v-show="openGroups.basic">

      <!-- 身份卡：照片在左，谱名/名讳/性别/世代在右，纵向只占两段 -->
      <div class="identity-grid">
        <div class="identity-photo">
          <el-form-item>
            <div class="photo-upload-area">
              <div class="photo-container">
                <img v-if="photoUrl" :src="photoUrl" class="photo-preview" @click="handleViewOriginal" />
                <div v-else class="photo-placeholder" @click="handleUploadPhoto">
                  <el-icon :size="36"><User /></el-icon>
                  <span>点击上传</span>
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
        </div>

        <div class="identity-fields">
          <el-form-item label="谱名" prop="name">
            <el-input v-model="form.name" placeholder="谱面显示名，如：文渊公" />
          </el-form-item>

          <el-form-item prop="hui">
            <template #label>
              <span class="label-with-help">名讳
                <el-tooltip content="行传「公讳××」取本名，如：文渊。可不填，留空则行传省略公讳段。" placement="top" :show-after="200">
                  <el-icon class="help-icon"><QuestionFilled /></el-icon>
                </el-tooltip>
              </span>
            </template>
            <el-input v-model="form.hui" placeholder="可不填" />
          </el-form-item>
        </div>
      </div>

      <!-- 性别 + 世代整行并排（放在照片行下方，宽度充足） -->
      <div class="identity-inline-row identity-inline-under">
        <el-form-item label="性别" prop="gender">
          <el-radio-group v-model="form.gender">
            <el-radio label="M">男</el-radio>
            <el-radio label="F">女</el-radio>
          </el-radio-group>
        </el-form-item>

        <el-form-item label="世代" prop="generation" class="generation-field">
          <el-input-number v-model="form.generation" :min="1" :max="50" />
        </el-form-item>
      </div>
      
      <el-form-item label="字辈/排行">
        <div class="zibei-paihang-row">
          <div class="preset-input">
            <el-input v-model="form.zibei" placeholder="输入或选字辈" clearable>
              <template #suffix>
                <el-dropdown trigger="click" placement="bottom-end" @command="v => form.zibei = v">
                  <el-icon class="preset-trigger"><ArrowDown /></el-icon>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item
                        v-for="item in zibeiOptions"
                        :key="item.id"
                        :command="item.name"
                      >{{ item.name }}</el-dropdown-item>
                      <el-dropdown-item v-if="!zibeiOptions.length" disabled>暂无字辈，请点「字辈管理」添加</el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </template>
            </el-input>
          </div>
          <div class="preset-input">
            <el-input v-model="form.排行" :placeholder="rankPlaceholder" clearable>
              <template #suffix>
                <el-dropdown trigger="click" placement="bottom-end" @command="v => form.排行 = v">
                  <el-icon class="preset-trigger"><ArrowDown /></el-icon>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item
                        v-for="r in rankOptionsByGender"
                        :key="r"
                        :command="r"
                      >{{ r }}</el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </template>
            </el-input>
          </div>
          <el-button size="small" class="zibei-manage-btn" @click="showZibeiManager = true">字辈管理</el-button>
        </div>
        <div class="field-hint">谱面排行按同父兄弟长幼填写（男丁论伯仲、女儿单独计）；下拉按当前性别给出预设，六子以上可直接输入；改动会调整树谱内同性别顺序。</div>
      </el-form-item>
      
      <el-form-item label="字号">
        <div class="public-row">
         <el-input v-model="form.zi" placeholder="请输入字" />
         <el-input v-model="form.hao" placeholder="请输入号" />
        </div>
      </el-form-item>      
      
          </div>
        </section>

        <!-- ② 生卒葬 -->
        <section class="editor-group" id="grp-life" :class="{ open: openGroups.life }">
          <button type="button" class="group-header" :aria-expanded="openGroups.life" @click="toggleGroup('life')">
            <span class="group-title">生卒葬</span>
            <el-icon class="group-arrow"><ArrowDown /></el-icon>
          </button>
          <div class="group-body" v-show="openGroups.life">

      <!-- 出生日期信息 -->
      <el-form-item label="生卒日期">
        <div class="public-row">
          <el-input v-model="form.birth_date" placeholder="出生日期" />
          <el-input v-model="form.death_date" placeholder="逝世日期" />
        </div>
      </el-form-item>

      <el-form-item>
        <template #label>
          <span class="label-with-help">在世状态
            <el-tooltip content="填写逝世日期会自动标为「已故」；留空即「未填」，可在统计页补录。" placement="top" :show-after="200">
              <el-icon class="help-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </span>
        </template>
        <el-select v-model="form.life_status" placeholder="未填" clearable style="width: 100%">
          <el-option label="在世" value="在世" />
          <el-option label="已故" value="已故" />
        </el-select>
      </el-form-item>

      <el-form-item label="享年">
        <el-input-number v-model="form.age_at_death" :min="0" :max="150" placeholder="请输入享年" />
      </el-form-item>

      <el-form-item label="早殇">
        <el-checkbox v-model="form.shang" :true-value="1" :false-value="0">
          早殇标记（齿录仅括注「殇」，不撰传文）
        </el-checkbox>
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

          </div>
        </section>

        <!-- ③ 婚姻子女 -->
        <section class="editor-group" id="grp-marriage" :class="{ open: openGroups.marriage }">
          <button type="button" class="group-header" :aria-expanded="openGroups.marriage" @click="toggleGroup('marriage')">
            <span class="group-title">婚姻子女</span>
            <el-icon class="group-arrow"><ArrowDown /></el-icon>
          </button>
          <div class="group-body" v-show="openGroups.marriage">
            <template v-if="person.id">
              <h4 class="subsection-title">配偶信息</h4>
              <div class="spouses-list">
                <div v-for="(spouse, index) in spouses" :key="spouse.id" class="spouse-item">
                  <el-tag size="large">{{ spouse.marriage_type || (spouse.marriage_order === 1 ? '元配' : `继配${spouse.marriage_order}`) }}</el-tag>
                  <span class="spouse-name">{{ spouse.name }}</span>
                  <el-select
                    v-if="!readOnly"
                    class="spouse-type-select"
                    size="small"
                    :model-value="spouse.marriage_type || ''"
                    placeholder="婚配类型"
                    clearable
                    @change="(val) => handleMarriageTypeChange(spouse, val)"
                  >
                    <el-option label="元配" value="元配" />
                    <el-option label="继配" value="继配" />
                    <el-option label="招赘" value="招赘" />
                    <el-option label="入赘" value="入赘" />
                  </el-select>
                  <el-button size="small" @click="viewPerson(spouse.id)">查看</el-button>
                </div>
              </div>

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
            </template>
            <p v-else class="group-hint">保存人员后，可在此维护配偶与子女信息。</p>

            <!-- 后裔注：仅对族谱树中无子女者生效——无子女无配偶默认注「无嗣」，可改为「后裔不详」等 -->
            <el-form-item>
              <template #label>
                <span class="label-with-help">后裔注
                  <el-tooltip content="仅对族谱树中无子女者生效：无配偶者行传默认注「无嗣」，后裔只是资料缺失时可改为「后裔不详」等替代；有配偶者默认不注。有子女者行传写「生子/传子」，此字段无效，无需填写。" placement="top" :show-after="200">
                    <el-icon class="help-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </span>
              </template>
              <el-select
                v-model="form.heir_note"
                class="bf-jt-select"
                :disabled="heirHasChildren"
                :placeholder="heirHasChildren ? '已有子女，无需填写' : '无子女时可选，留空按谱例'"
                filterable
                allow-create
                clearable
              >
                <el-option label="后裔不详" value="后裔不详" />
                <el-option label="后裔待考" value="后裔待考" />
                <el-option label="迁外失考" value="迁外失考" />
                <el-option label="止" value="止" />
              </el-select>
              <div class="field-hint">{{ heirNoteHint }}</div>
            </el-form-item>
          </div>
        </section>

        <!-- ④ 出继兼祧 -->
        <section class="editor-group" id="grp-inherit" :class="{ open: openGroups.inherit }">
          <button type="button" class="group-header" :aria-expanded="openGroups.inherit" @click="toggleGroup('inherit')">
            <span class="group-title">出继兼祧</span>
            <el-icon class="group-arrow"><ArrowDown /></el-icon>
          </button>
          <div class="group-body" v-show="openGroups.inherit">
            <p class="group-hint">谱例：嗣父/养父在上方「父母」处填写；出继、出养者在此选择本生父，并按原谱填本生父房排行，齿录自动注记「出继某某为嗣」或「出养于某某」；独子兼承伯、叔两房用「兼祧」（限男丁）。</p>

      <!-- 家庭关系 -->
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
          placeholder="出继/出养者选择本生父（嗣父/养父填上方父亲）"
        >
          <el-option v-for="p in malePersonOptions" :key="p.id" :label="personOptionLabel(p)" :value="p.id" />
        </el-select>
      </el-form-item>

      <el-form-item label="本生父房排行">
        <el-select
          v-model="form.bf_rank"
          class="bf-jt-select"
          :disabled="!form.bf_id"
          filterable
          allow-create
          clearable
          placeholder="选填：长子/次子/三子…"
        >
          <el-option v-for="r in rankOptions" :key="r" :label="r" :value="r" />
        </el-select>
        <div class="field-hint">按本生父原谱中的排行选择（男丁填 X子、女儿填 X女），不随树谱顺序重算；此项在本生父行传中占位，决定在房兄弟的排行顺延。留空则行传只写「子某某」。</div>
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

      <el-form-item>
        <template #label>
          <span class="label-with-help">关系类型
            <el-tooltip content="过继/出养填「本生父」，兼祧（男丁）填「兼祧对象」；入赘/出赘属婚姻，请在配偶的婚配类型中设置。" placement="top" :show-after="200">
              <el-icon class="help-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </span>
        </template>
        <el-select v-model="form.family_relationship" placeholder="请选择关系类型" clearable>
          <el-option label="出继为嗣" value="出继为嗣" />
          <el-option label="出养" value="出养" />
          <el-option label="兼祧" value="兼祧" />
          <el-option label="继子女" value="继子女" />
        </el-select>
        <div class="field-hint field-rule">本生父、兼祧对象均不可与谱面父亲相同。</div>
      </el-form-item>

      <el-form-item label="称谓（自动）">
        <el-input :model-value="derivedRelationship" disabled placeholder="由关系类型与性别自动推导" />
        <div class="field-hint">称谓由系统推导，不可手工填写，避免与过继方向矛盾。</div>
      </el-form-item>
      
          </div>
        </section>

        <!-- ⑤ 履历简介 -->
        <section class="editor-group" id="grp-career" :class="{ open: openGroups.career }">
          <button type="button" class="group-header" :aria-expanded="openGroups.career" @click="toggleGroup('career')">
            <span class="group-title">履历简介</span>
            <el-icon class="group-arrow"><ArrowDown /></el-icon>
          </button>
          <div class="group-body" v-show="openGroups.career">

      <!-- 履历简介：一段式自由撰写，编写人自行组织措辞 -->
      <el-form-item>
        <template #label>
          <span class="label-with-help">履历简介
            <el-tooltip content="此段原样写入行传，每行一句自动断句。名讳、字、号及生卒葬仍由上方独立字段填写；留空时旧数据按原规则兜底拼接。" placement="top" :show-after="200">
              <el-icon class="help-icon"><QuestionFilled /></el-icon>
            </el-tooltip>
          </span>
        </template>
        <el-input
          v-model="form.bio"
          type="textarea"
          :rows="12"
          placeholder="按谱牒笔法自行组织：出身、学历、官职、事迹、评价等，如「邑庠生，候选知县，历署某某县知县，累迁某某府知府」。每行一句，自动断句。"
        />
      </el-form-item>
          </div>
        </section>

        <!-- ⑥ 行传拼接说明：只列规则，结果见顶部吸附条 -->
        <section class="editor-group" id="grp-bio-preview" :class="{ open: openGroups.bioPreview }">
          <button type="button" class="group-header" :aria-expanded="openGroups.bioPreview" @click="toggleGroup('bioPreview')">
            <span class="group-title">行传拼接说明</span>
            <el-icon class="group-arrow"><ArrowDown /></el-icon>
          </button>
          <div class="group-body" v-show="openGroups.bioPreview">
            <p class="bio-preview-intro">行传按「起首句 → 履历简介 → 生卒葬」拼接，留空的部分整段跳过。履历简介由编写人自由组织措辞，如何行文由编写人决定。此处仅预览个人履历，结果见族谱树上的「行传 · 实时拼接」气泡。</p>
            <p class="bio-preview-note">配偶、生子、传子由系统按族谱树关系自动生成并写入打印行传（子名带朱色页码引用），此处不显示，请勿误以为漏填。</p>
            <dl class="bio-map">
              <div class="bio-map-row"><dt>名讳 / 字 / 号</dt><dd>公讳××，字××，号××。</dd></div>
              <div class="bio-map-row"><dt>履历简介</dt><dd>原文写入；每行视为一句，自动补句号</dd></div>
              <div class="bio-map-row"><dt>生卒 / 葬地</dt><dd>生××，卒××，葬于××。</dd></div>
              <div class="bio-map-row"><dt>女眷</dt><dd>借父讳起首，如「某公之女。」，不写公讳</dd></div>
              <div class="bio-map-row"><dt>早殇</dt><dd>不撰传文（谱面仅括注「殇」）</dd></div>
            </dl>
          </div>
        </section>
      </el-form>
    </template>

    <el-empty v-else description="点击左侧族谱树中的人名查看" />

    <!-- 字辈管理对话框 -->
    <ZibeiManager v-model="showZibeiManager" @saved="handleZibeiSaved" />

    <!-- 原图查看对话框 -->
    <el-dialog v-model="viewOriginalDialogVisible" title="原图" width="60%">
      <div class="original-photo-container">
        <img v-if="originalPhotoUrl" :src="originalPhotoUrl" class="original-photo" />
      </div>
    </el-dialog>

  </div>
</template>

<script setup>
import { ref, reactive, watch, computed, inject, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { User, Male, Female, ArrowDown, QuestionFilled } from '@element-plus/icons-vue'
import { GenealogyDB } from '../utils/db'
import { parseRank, rankLabel } from '../utils/rank'
import { buildBioText, normalizeRelationshipType, deriveRelationshipLabel } from '../utils/bioText'
import { geocodeAddress } from '../utils/amap'
import ZibeiManager from './ZibeiManager.vue'

const props = defineProps({
  person: {
    type: Object,
    default: null
  },
  // 窄屏侧滑抽屉模式下显示「收起」按钮
  closable: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['saved', 'deleted', 'view-person', 'preview-change', 'close'])

const { state: storeState } = inject('store')
const readOnly = computed(() => storeState.readOnly)

// 分组折叠状态：切换人员时重置为仅展开「基本信息」
const openGroups = reactive({ basic: true, life: false, marriage: false, inherit: false, career: false, bioPreview: false })
const resetGroups = () => Object.keys(openGroups).forEach((k) => { openGroups[k] = k === 'basic' })

const toggleGroup = (key) => {
  openGroups[key] = !openGroups[key]
}

const formRef = ref(null)
const saving = ref(false)
const geocoding = ref(false)
const photoInputRef = ref(null)
const photoUrl = ref('')

const form = reactive({
  name: '',
  hui: '',
  gender: 'M',
  generation: 1,
  birth_date: null,
  death_date: null,
  life_status: '',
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
  bf_rank: '',
  jt_id: '',
  parent_relationship: '',
  family_relationship: '',
  occupation: '',
  official_title: '',
  education: '',
  achievements: '',
  evaluation: '',
  bio: '',
  photo_path: '',
  shang: 0,
  heir_note: ''
})

const rules = {
  name: [{ required: true, message: '请输入谱名', trigger: 'blur' }],
  gender: [{ required: true, message: '请选择性别', trigger: 'change' }]
}

const spouses = ref([])
const children = ref([])
const possibleChildren = ref([])
const showChildSelection = ref(false)

/* 后裔注联动：按族谱树中是否已有子女区别对待。
 * 有子女 → 禁用并提示行传写「生子/传子」；无子女 → 可填，提示按有无配偶区分默认行为（与引擎 impBio 口径一致）。 */
const heirHasChildren = computed(() => children.value.length > 0)
const heirNoteHint = computed(() => {
  if (heirHasChildren.value) {
    return `此人族谱树中已有子女 ${children.value.length} 人，行传按谱例写「生子/传子」，后裔注无效，无需填写。`
  }
  return spouses.value.length > 0
    ? '此人族谱树中暂无子女：留空时行传不注（仅提配偶）；后裔资料缺失时可选「后裔不详」等，将写入齿录。'
    : '此人族谱树中暂无子女：留空时行传按谱例注「无嗣」；后裔资料缺失时可选「后裔不详」等，替代「无嗣」写入齿录。'
})
const showZibeiManager = ref(false)
const zibeiOptions = ref([])
const allMalePersons = ref([])

/* 排行规范选项：子/女各 1~5，供谱面排行与本生父房排行下拉选用。
 * 下拉均开启 allow-create，六子及以上可直接手输（如「六子」「十女」）。
 * rankLabel 生成 长子/次子/三子…与 长女/次女…，兼容 parseRank 反解。 */
const rankOptions = Array.from({ length: 5 }, (_, i) => [rankLabel(i + 1, 'M'), rankLabel(i + 1, 'F')]).flat()

/* 谱面排行下拉只按当前性别给预设：男丁 长子/次子/三子…，女眷 长女/次女/三女…，
 * 不再男女混排。输入框始终可编辑，六子及以上等非常规排行直接手输即可。
 * 性别切换后预设即时更新；已填文本不自动改写，交由编写人自行确认。 */
const rankOptionsByGender = computed(() =>
  Array.from({ length: 5 }, (_, i) => rankLabel(i + 1, form.gender === 'F' ? 'F' : 'M'))
)
const rankPlaceholder = computed(() =>
  form.gender === 'F' ? '长女/次女，可直接输入' : '长子/次子，可直接输入'
)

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

/* 行传实时预览：与打印共用 buildBioText，不另写一份拼接逻辑。
 * 父亲对象从已加载的全库男性中按 father_id 取（女眷起首借父讳定位用），纯内存无库查询。 */
const bioPreviewText = computed(() => {
  const father = form.father_id
    ? allMalePersons.value.find(p => p.id === form.father_id) || null
    : null
  return buildBioText(form, father)
})

/* 把实时拼接结果上抛给父级：族谱树下方的浮动气泡要显示同一份文本。
 * 仍只算一次（computed 缓存），这里仅做事件转发。 */
watch(bioPreviewText, text => emit('preview-change', text), { immediate: true })

/* 在世状态联动：填逝世日期 → 自动标已故；清空逝世日期且当前为已故 → 回到未填 */
watch(() => form.death_date, (val) => {
  if (val != null && String(val).trim() !== '') form.life_status = '已故'
  else if (form.life_status === '已故') form.life_status = ''
})

const personOptionLabel = (p) => `${p.name}（${p.generation || '?'}世）`

/* 第 4 条：关系类型归一化 + 称谓只读推导。
 * 加载旧库时把 family_relationship/parent_relationship 旧值收敛为单一关系类型；
 * 称谓由「关系类型 + 性别」自动推导，只读展示，不再人工填写，避免矛盾组合。 */
const derivedRelationship = computed(() => deriveRelationshipLabel(form.family_relationship, form.gender))

/* 称谓随「关系类型 + 性别」自动同步到存储字段，供行传注记与打印读取 */
watch(derivedRelationship, label => { form.parent_relationship = label }, { immediate: true })

/* 保存前校验关系类型与 bf_id/bf_rank/jt_id 的一致性，返回错误文案或空串 */
const validateRelations = () => {
  const rel = form.family_relationship || ''
  if (!rel && form.bf_id) {
    return '已填写本生父，但关系类型为空；请选择「出继为嗣」或「出养」。'
  }
  if (!rel && form.jt_id) {
    return '已填写兼祧对象，但关系类型为空；请选择「兼祧」。'
  }
  if (form.bf_rank && !form.bf_id) {
    return '已填写本生父房排行，但未填本生父；请先选择本生父。'
  }
  if (!rel) return ''

  const needsBioFather = (rel === '出继为嗣' || rel === '出养')
  if (needsBioFather && !form.bf_id) {
    return `「${rel}」需填写本生父（出继/出养者生父）；若只是本房亲子，请清空关系类型。`
  }
  if (form.bf_rank && parseRank(form.bf_rank) == null) {
    return '本生父房排行须填「长子/次子/三子」等可识别格式，留空则行传只写「子某某」。'
  }
  if (rel === '兼祧' && form.gender !== 'M') {
    return '「兼祧」为男丁兼承两房之制，性别须为男。'
  }
  if (rel === '兼祧' && !form.jt_id) {
    return '「兼祧」需选择兼祧对象（被兼祧之伯/叔）。'
  }
  if (form.bf_id && !needsBioFather) {
    return `已填写本生父，但关系类型为「${rel}」；请选择「出继为嗣」或「出养」。`
  }
  if (form.jt_id && rel !== '兼祧') {
    return `已填写兼祧对象，但关系类型为「${rel}」；请选择「兼祧」。`
  }
  if (form.bf_id && form.bf_id === form.father_id) {
    return '本生父不能与谱面父亲（嗣父/养父）为同一人；请检查父子关系或改选本生父。'
  }
  if (form.bf_id && form.jt_id && form.bf_id === form.jt_id) {
    return '本生父与兼祧对象不能为同一人。'
  }
  if (form.jt_id && form.jt_id === form.father_id) {
    return '兼祧对象不能与谱面父亲为同一人。'
  }
  return ''
}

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
    hui: '',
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
    shang: 0,
    heir_note: ''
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

  // 没有 photos 文件夹时提示创建；已存在则直接保存，不打扰
  if (!GenealogyDB.hasPhotosDirectory()) {
    if (!GenealogyDB.hasDbDirectory()) {
      ElMessage.warning('请先把族谱保存到文件夹，再添加照片')
      return
    }
    try {
      await ElMessageBox.confirm(
        '当前族谱文件夹下还没有 photos 文件夹，是否创建并保存照片？',
        '创建照片文件夹',
        { type: 'info', confirmButtonText: '创建并保存', cancelButtonText: '取消' }
      )
      const created = await GenealogyDB.createPhotosDirectory()
      if (!created) {
        ElMessage.error('创建 photos 文件夹失败')
        return
      }
    } catch (e) {
      return
    }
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
  // 切换人员时折叠状态归位，避免沿用上一人的展开布局
  resetGroups()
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
      hui: newPerson.hui || '',
      gender: newPerson.gender || 'M',
      generation: newPerson.generation || 1,
      birth_date: newPerson.birth_date || null,
      death_date: newPerson.death_date || null,
      life_status: newPerson.life_status || '',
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
      bf_rank: newPerson.bf_rank || '',
      jt_id: newPerson.jt_id || '',
      // 第 4 条：两字段合并——关系类型归一化，称谓由系统推导（见 derivedRelationship 的 watch）
      parent_relationship: '',
      family_relationship: normalizeRelationshipType(newPerson),
      occupation: newPerson.occupation || '',
      official_title: newPerson.official_title || '',
      education: newPerson.education || '',
      achievements: newPerson.achievements || '',
      evaluation: newPerson.evaluation || '',
      bio: newPerson.bio || '',
      photo_path: newPerson.photo_path || '',
      shang: newPerson.shang ? 1 : 0,
      heir_note: newPerson.heir_note || ''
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
    if (!valid) {
      // 校验失败时展开全部分组，确保错误提示可见
      Object.keys(openGroups).forEach((k) => { openGroups[k] = true })
      return
    }

    // 第 4 条：关系类型与 bf_id/jt_id 的一致性校验（避免矛盾组合）
    const relErr = validateRelations()
    if (relErr) {
      openGroups.inherit = true
      ElMessage.warning(relErr)
      return
    }

    saving.value = true
    try {
      // 清理表单数据，将 undefined 转为 null
      const cleanData = {}
      for (const key in form) {
        cleanData[key] = form[key] === undefined ? null : form[key]
      }
      
      if (props.person && props.person.id) {
        // 排行变更：检测有效性，决定是否需要反写树顺序
        const oldRank = props.person.排行 || ''
        const newRank = cleanData.排行 || ''
        const rankChanged = newRank !== oldRank
        const rankValid = !!newRank && parseRank(newRank) != null

        // 更新（先存用户填写的排行文本）
        GenealogyDB.updatePerson(props.person.id, cleanData)

        if (rankChanged && newRank && !rankValid) {
          // 非法文本：已保存，但不参与长幼排序、不写回树
          ElMessage.warning(`排行「${newRank}」无法识别（应填 长子/次子/长女 或数字），已保存但不参与长幼排序`)
        } else if (rankChanged && rankValid) {
          // 有效排行：反写树顺序（同性别组内定位），随后重算会覆盖为实际值
          const r = GenealogyDB.reorderByRank(props.person.id, newRank)
          if (r.ok && r.appliedRank && r.appliedRank !== newRank) {
            form.排行 = r.appliedRank
            ElMessage.info(`排行按同性别实际人数调整为「${r.appliedRank}」`)
          }
        }
        // 本生父房排行占位随出继信息变化：重算新旧本生父房，纠正/还原在房兄弟排行
        const oldBfId = props.person.bf_id || ''
        const oldBfRank = props.person.bf_rank || ''
        const newBfId = cleanData.bf_id || ''
        const newBfRank = cleanData.bf_rank || ''
        if (newBfId && (newBfId !== oldBfId || newBfRank !== oldBfRank)) {
          GenealogyDB.recalcRanksByParent(newBfId)
        }
        if (oldBfId && oldBfId !== newBfId) {
          GenealogyDB.recalcRanksByParent(oldBfId)
        }
        // 实时保存到数据库
        await GenealogyDB.saveFile()
      } else {
        // 新增
        const newId = GenealogyDB.addPerson(cleanData)
        cleanData.id = newId
        // 新增出继者：本生父房需按 bf_rank 占位重算
        if (cleanData.bf_id) GenealogyDB.recalcRanksByParent(cleanData.bf_id)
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
    
    // 执行删除操作（先留本生父，删后重算该房占位）
    const deletedBfId = props.person.bf_id || ''
    GenealogyDB.deletePerson(props.person.id)
    if (deletedBfId) GenealogyDB.recalcRanksByParent(deletedBfId)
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

// 修改婚配类型（元配/继配/招赘/入赘）
const handleMarriageTypeChange = async (spouse, val) => {
  if (readOnly.value) {
    ElMessage.warning('当前展示的是在线库（只读）。请新建本地族谱或打开本地 .db 文件后再编辑。')
    return
  }
  try {
    GenealogyDB.updateMarriageType(spouse.marriage_id, val)
    await GenealogyDB.saveFile()
    loadRelatedPersons(props.person.id)
    ElMessage.success('婚配类型已更新')
  } catch (error) {
    console.error('更新婚配类型失败:', error)
    ElMessage.error('更新婚配类型失败: ' + error.message)
  }
}

// 为女性配偶添加子女（一人只能挂一个母亲名下，已有母亲时确认后改挂）
const addChildToMother = async (childId) => {
  try {
    if (readOnly.value) {
      ElMessage.warning('当前展示的是在线库（只读）。请新建本地族谱或打开本地 .db 文件后再编辑。')
      return
    }
    const child = GenealogyDB.getPerson(childId)
    if (!child) return

    // 预检：是否已挂在此人名下 / 是否已有其他母亲
    const parents = GenealogyDB.getParents(childId)
    const alreadyMine = parents.some(p => p.relation_type === 'mother' && p.id === props.person.id)
    if (alreadyMine) {
      ElMessage.info(`「${child.name}」已挂在此人名下`)
      return
    }
    const oldMother = parents.find(p => p.relation_type === 'mother' && p.id !== props.person.id)
    if (oldMother) {
      try {
        await ElMessageBox.confirm(
          `「${child.name}」已挂在「${oldMother.name}」名下。一人只能有一个母亲，是否改挂到「${props.person.name}」名下？原母子关系将解除。`,
          '改挂母亲确认',
          { confirmButtonText: '改挂', cancelButtonText: '取消', type: 'warning' }
        )
      } catch { return }
      // 解除旧母子关系（persons.mother_id 随下方更新自动换新）
      GenealogyDB.removeParentChild(oldMother.id, childId)
    }

    // 添加亲子关系（母亲）
    GenealogyDB.addParentChild(props.person.id, childId, 'mother')
    // 同步写 persons.mother_id（与 parent_child 双轨保持一致）
    GenealogyDB.updatePerson(childId, { ...child, mother_id: props.person.id })
    // 实时保存到数据库
    await GenealogyDB.saveFile()
    // 重新加载相关人员
    loadRelatedPersons(props.person.id)
    // 改挂影响树形结构（子女归属母亲节点），通知父组件刷新树
    emit('saved')
    ElMessage.success(oldMother ? `已将「${child.name}」改挂到此名下` : '添加子女成功')
  } catch (error) {
    console.error('添加子女失败:', error)
    ElMessage.error('添加子女失败: ' + error.message)
  }
}
</script>

<style scoped>
.person-editor {
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber),
    repeating-linear-gradient(90deg, transparent 0 28px, rgba(160, 138, 108, .028) 28px 29px);
  background-blend-mode: multiply, normal;
  border-radius: 2px;
  padding: var(--space-4);
  box-shadow: 0 2px 4px rgba(74, 58, 38, .06), 0 14px 30px -14px rgba(74, 58, 38, .22);
  height: 100%;
  overflow-y: auto;
  margin-top: var(--space-3);
}

/* 标题栏 + 行传吸附条同处一个 sticky 容器，一起钉在侧栏顶部、不会互相重叠。
   盒模型与族谱树 .tree-header 对齐（无顶部 padding/负 margin），伪元素向上左右延伸白底 */
/* 标题栏 sticky 常驻：与族谱树 .tree-header 同高对齐（盒模型一致），伪元素向上左右延伸白底 */
.editor-header {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
  padding-bottom: var(--space-2);
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
  border-bottom: 1px solid rgba(196, 148, 100, .3);
}

.editor-header::before {
  content: '';
  position: absolute;
  top: calc(-1 * var(--space-4));
  left: calc(-1 * var(--space-4));
  right: calc(-1 * var(--space-4));
  height: var(--space-4);
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
}

.header-right {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-shrink: 0;
}

.header-actions {
  display: flex;
  gap: var(--space-2);
  flex-shrink: 0;
}

/* 窄屏侧滑抽屉的「收起」按钮 */
.drawer-close-btn {
  min-height: 32px;
  padding: 0 var(--space-3);
  border: 1px solid rgba(196, 148, 100, .45);
  border-radius: 2px;
  background: var(--color-paper);
  font-size: var(--text-xs);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  letter-spacing: .08em;
  color: var(--color-cinnabar);
  cursor: pointer;
  white-space: nowrap;
  transition: background .18s, border-color .18s;
}

.drawer-close-btn:hover {
  background: rgba(166, 58, 46, .08);
  border-color: var(--color-cinnabar);
}

.section-title {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 600;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  color: var(--color-ink);
}

.header-person {
  font-size: var(--text-base);
  font-weight: 400;
  color: var(--color-ink-soft);
}

/* 只读小朱签：与页脚朱印、弹窗朱点呼应 */
.readonly-badge {
  font-size: var(--text-xs);
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  letter-spacing: .1em;
  color: var(--color-cinnabar);
  background: rgba(166, 58, 46, .08);
  border: 1px solid rgba(166, 58, 46, .35);
  border-radius: 2px;
  padding: 2px var(--space-2);
}

.editor-form {
  width: 100%;
}

.editor-group {
  border: 1px solid var(--color-neutral-200);
  border-radius: 6px;
  margin-bottom: var(--space-3);
  overflow: hidden;
}

.group-header {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-3) var(--space-4);
  background: none;
  border: none;
  cursor: pointer;
}

.group-header:hover {
  background: var(--color-neutral-50);
}

.group-title {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-neutral-900);
}

.group-arrow {
  color: var(--color-neutral-400);
  transition: transform 0.2s;
}

.editor-group.open .group-arrow {
  transform: rotate(180deg);
}

.group-body {
  padding: var(--space-3) var(--space-4) var(--space-4);
  border-top: 1px solid var(--color-neutral-200);
}

.group-hint {
  margin: 0 0 var(--space-3);
  font-size: var(--text-xs);
  line-height: 1.5;
  color: var(--color-neutral-500);
}

.group-body .subsection-title {
  margin-top: var(--space-2);
}

/* 行传预览：字段映射表 + 实时拼接结果 */
.bio-preview-intro {
  margin: 0 0 var(--space-3);
  font-size: var(--text-xs);
  line-height: 1.6;
  color: var(--color-neutral-500);
}

.bio-preview-note {
  margin: 0 0 var(--space-3);
  padding: var(--space-2) var(--space-3);
  border-left: 3px solid var(--color-primary);
  background: var(--color-neutral-50);
  font-size: var(--text-xs);
  line-height: 1.6;
  color: var(--color-neutral-600);
}

.bio-map {
  margin: 0 0 var(--space-3);
  padding: var(--space-2) var(--space-3);
  background: var(--color-neutral-50);
  border-radius: 6px;
}

.bio-map-row {
  display: flex;
  gap: var(--space-2);
  padding: var(--space-1) 0;
  font-size: var(--text-xs);
  line-height: 1.5;
  border-bottom: 1px dashed var(--color-neutral-200);
}

.bio-map-row:last-child {
  border-bottom: none;
}

.bio-map-row dt {
  flex: 0 0 92px;
  color: var(--color-neutral-600);
}

.bio-map-row dd {
  margin: 0;
  color: var(--color-neutral-800);
}

/* 身份卡：照片在左、字段在右，两段高度对齐；窄屏回退纵向堆叠 */
.identity-grid {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
  align-items: flex-start;
}

.identity-photo {
  flex: 0 0 147px;
}

/* basis 必须为 0：若用固定 240px，flex-wrap 会按 147+16+240 判断放不下而整块换行，
 * 导致照片右侧留空。0  basis 保证先同行，再由 grow 填满剩余宽度。 */
.identity-fields {
  flex: 1 1 0;
  min-width: 140px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.identity-inline-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  align-items: flex-end;
}

.identity-inline-row .el-form-item {
  margin-bottom: 0;
}

.identity-inline-under {
  gap: var(--space-5);
  margin-top: var(--space-2);
}

.identity-inline-under .el-form-item {
  flex: 0 0 auto;
}

.generation-field .el-input-number {
  width: 104px;
}

.label-with-help {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
}

.help-icon {
  font-size: var(--text-sm);
  color: var(--color-neutral-400);
  cursor: help;
}

.field-rule {
  color: var(--color-neutral-600);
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

.spouse-type-select {
  width: 120px;
  flex-shrink: 0;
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
  flex-wrap: wrap;
  gap: var(--space-2);
  align-items: center;
}

.tomb-address-row .el-input {
  flex: 1;
  min-width: 160px;
}

.public-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.public-row .el-input {
  flex: 1;
  min-width: 140px;
}

.bf-jt-select {
  width: 100%;
}

.zibei-paihang-row {
  display: flex;
  flex-wrap: nowrap;
  gap: var(--space-2);
  align-items: center;
}

/* 输入框常驻，三角只在框内作为下拉入口；不再用「点开才出现输入框」的 select */
.zibei-paihang-row .preset-input {
  flex: 1 1 0;
  min-width: 0;
}

.preset-trigger {
  /* Element Plus 把输入框后缀区设为 pointer-events:none，三角必须显式恢复点击 */
  pointer-events: auto;
  cursor: pointer;
  font-size: var(--text-sm);
  color: var(--color-neutral-400);
  padding: 0 2px;
}

.preset-trigger:hover {
  color: var(--color-primary);
}

.zibei-manage-btn {
  flex: 0 0 auto;
  white-space: nowrap;
}

.geocode-btn {
  flex-shrink: 0;
}

/* 手机端查谱：身份卡与表单控件收紧，避免窄屏横向溢出 */
@media (max-width: 640px) {
  .identity-grid { gap: var(--space-3); }
  .identity-photo { flex: 0 0 110px; }
  .photo-container { width: 110px; height: 148px; }
  .identity-fields { min-width: 0; }
  .generation-field .el-input-number { width: 96px; }
  .bio-map-row dt { flex: 0 0 72px; }
  .editor-header { padding-bottom: var(--space-2); }
}

.coord-hint {
  font-size: var(--text-sm);
  color: var(--color-neutral-500);
  margin-top: var(--space-1);
}

.field-hint {
  font-size: var(--text-xs);
  color: var(--color-neutral-500);
  line-height: 1.5;
  margin-top: 2px;
}
</style>