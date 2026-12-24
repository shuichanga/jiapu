<template>
  <main class="map-dashboard-page">

    <el-empty v-if="!dbReady" description="请先打开数据库" :image-size="200">
      <el-button type="primary" @click="handleOpenDb">打开数据库</el-button>
    </el-empty>

    <section v-else class="map-content">
      <aside class="map-sidebar">
        <div class="sidebar-search">
          <el-input
            v-model="searchKeyword"
            placeholder="搜索姓名或地址"
            clearable
            prefix-icon="Search"
          />
        </div>

        <div class="sidebar-list">
          <div
            v-for="person in filteredPersons"
            :key="person.id"
            class="list-item"
            :class="{ active: activeMarkerId === person.id }"
            @click="focusMarker(person)"
          >
            <div class="item-info">
              <span class="item-name">{{ person.name }}</span>
              <span class="item-address">{{ person.tomb_address || person.burial_place }}</span>
            </div>
          </div>

          <div v-if="filteredPersons.length === 0" class="empty-hint">
            <p>暂无已标记墓地</p>
            <p class="hint-text">点击"选点标记"在地图上选点，或编辑成员填写地址</p>
          </div>
        </div>
      </aside>

      <div
        class="map-container"
        ref="mapContainerRef"
      >
        <div class="map-toolbar">
          <button class="toolbar-btn" @click="toggleMapLayer">
            {{ isSatellite ? '地图' : '卫星' }}
          </button>
          <span class="toolbar-divider"></span>
          <button
            class="toolbar-btn pick-toolbar-btn"
            :class="{ active: pickMode }"
            @click="togglePickMode"
          >
            {{ pickMode ? '退出' : '选点' }}
          </button>
        </div>
      </div>
    </section>

    <el-dialog
      v-model="pickDialogVisible"
      title="选择标记人员"
      width="520px"
      :close-on-click-modal="false"
    >
      <div class="pick-dialog">
        <div class="picked-info">
          <p><strong>选中位置：</strong>{{ pickedAddress }}</p>
          <p><strong>坐标：</strong>{{ pickedLng.toFixed(6) }}, {{ pickedLat.toFixed(6) }}</p>
        </div>

        <div class="person-selector">
          <el-input
            v-model="personSearch"
            placeholder="搜索人员"
            clearable
            style="margin-bottom: var(--space-3);"
          />
          <div class="person-list">
            <div
              v-for="person in selectablePersons"
              :key="person.id"
              class="person-option"
              :class="{ selected: selectedPersonIds.includes(person.id) }"
              @click="togglePersonSelection(person.id)"
            >
              <el-checkbox
                :model-value="selectedPersonIds.includes(person.id)"
                @change="togglePersonSelection(person.id)"
                @click.stop
              />
              <span class="person-name">{{ person.name }}</span>
              <span class="person-gen">{{ person.generation }}代</span>
            </div>
            <div v-if="selectablePersons.length === 0" class="empty-person">
              无匹配人员
            </div>
          </div>
        </div>

        <div class="dialog-actions">
          <el-button @click="pickDialogVisible = false">取消</el-button>
          <el-button
            type="primary"
            @click="confirmPick"
            :disabled="selectedPersonIds.length === 0"
            :loading="savingPick"
          >
            确认标记（{{ selectedPersonIds.length }}人）
          </el-button>
        </div>
      </div>
    </el-dialog>
  </main>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { GenealogyDB } from '../utils/db'
import { loadAMap, reverseGeocode } from '../utils/amap'
import { ElMessage } from 'element-plus'
const mapContainerRef = ref(null)
const searchKeyword = ref('')
const activeMarkerId = ref(null)
const dbReady = ref(false)

const pickMode = ref(false)
const pickDialogVisible = ref(false)
const pickedLng = ref(0)
const pickedLat = ref(0)
const pickedAddress = ref('')
const personSearch = ref('')
const selectedPersonIds = ref([])
const savingPick = ref(false)
const isSatellite = ref(false)

let mapInstance = null
let markersMap = {}
let infoWindow = null
let pickMarker = null
let mapClickHandler = null
let satelliteLayer = null
let standardLayer = null

function handleWindowResize() {
  if (mapInstance) mapInstance.resize()
}

onMounted(() => {
  window.addEventListener('resize', handleWindowResize)
  if (!GenealogyDB.isLoaded()) {
    dbReady.value = false
    return
  }
  dbReady.value = true
  initMap()
})

const handleOpenDb = async () => {
  const success = await GenealogyDB.openFile()
  if (success) {
    dbReady.value = true
    ElMessage.success('数据库加载成功')
    await nextTick()
    initMap()
  }
}

const allPersons = computed(() => {
  if (!dbReady.value) return []
  return GenealogyDB.getAllPersons()
})

const personsWithTomb = computed(() => {
  return allPersons.value.filter(p => p.tomb_address)
})

const filteredPersons = computed(() => {
  if (!searchKeyword.value) return personsWithTomb.value
  const keyword = searchKeyword.value.toLowerCase()
  return personsWithTomb.value.filter(p =>
    p.name.toLowerCase().includes(keyword) ||
    (p.tomb_address && p.tomb_address.toLowerCase().includes(keyword)) ||
    (p.burial_place && p.burial_place.toLowerCase().includes(keyword))
  )
})

const selectablePersons = computed(() => {
  if (!personSearch.value) return allPersons.value
  const keyword = personSearch.value.toLowerCase()
  return allPersons.value.filter(p => p.name.toLowerCase().includes(keyword))
})

function togglePickMode() {
  pickMode.value = !pickMode.value
  if (pickMode.value) {
    enableMapClick()
  } else {
    disableMapClick()
  }
}

function toggleMapLayer() {
  if (!mapInstance) return
  isSatellite.value = !isSatellite.value
  if (isSatellite.value) {
    mapInstance.add(satelliteLayer)
  } else {
    mapInstance.remove(satelliteLayer)
  }
}

function enableMapClick() {
  if (!mapInstance) return
  disableMapClick()
  mapClickHandler = (e) => {
    handleMapClick(e.lnglat.getLng(), e.lnglat.getLat())
  }
  mapInstance.on('click', mapClickHandler)
  mapContainerRef.value?.classList.add('pick-mode')
  nextTick(() => {
    mapInstance.resize()
  })
}

function disableMapClick() {
  if (mapInstance && mapClickHandler) {
    mapInstance.off('click', mapClickHandler)
    mapClickHandler = null
  }
  if (pickMarker && mapInstance) {
    mapInstance.remove(pickMarker)
    pickMarker = null
  }
  mapContainerRef.value?.classList.remove('pick-mode')
  nextTick(() => {
    if (mapInstance) mapInstance.resize()
  })
}

async function handleMapClick(lng, lat) {
  pickedLng.value = lng
  pickedLat.value = lat
  pickedAddress.value = '正在解析地址...'

  if (pickMarker) {
    mapInstance.remove(pickMarker)
  }
  pickMarker = new AMap.Marker({
    position: [lng, lat],
    title: '选点',
  })
  mapInstance.add(pickMarker)

  try {
    const address = await reverseGeocode(lng, lat)
    pickedAddress.value = address
  } catch (error) {
    pickedAddress.value = `${lng.toFixed(6)}, ${lat.toFixed(6)}`
  }

  selectedPersonIds.value = []
  personSearch.value = ''
  pickDialogVisible.value = true
}

function togglePersonSelection(personId) {
  const index = selectedPersonIds.value.indexOf(personId)
  if (index > -1) {
    selectedPersonIds.value.splice(index, 1)
  } else {
    selectedPersonIds.value.push(personId)
  }
}

async function confirmPick() {
  savingPick.value = true
  try {
    const updatedCount = selectedPersonIds.value.filter(id => {
      const person = GenealogyDB.getPerson(id)
      if (!person) return false
      person.tomb_lng = pickedLng.value
      person.tomb_lat = pickedLat.value
      person.tomb_address = pickedAddress.value
      GenealogyDB.updatePerson(id, person)
      return true
    })

    await GenealogyDB.saveFile()

    addMarkers()
    ElMessage.success(`已成功标记 ${updatedCount.length} 人`)
  } catch (error) {
    console.error('保存标记失败:', error)
    ElMessage.error('保存失败: ' + error.message)
  } finally {
    savingPick.value = false
    pickDialogVisible.value = false
    pickMode.value = false
    disableMapClick()
  }
}

async function initMap() {
  try {
    const AMap = await loadAMap()

    mapInstance = new AMap.Map(mapContainerRef.value, {
      zoom: 4,
      center: [104.5, 35.8],
    })

    mapInstance.setLimitBounds(
      new AMap.Bounds(
        [73.5, 3.8],
        [135.1, 53.5]
      )
    )

    mapInstance.addControl(new AMap.ToolBar())
    mapInstance.addControl(new AMap.Scale())

    satelliteLayer = new AMap.TileLayer.Satellite()

    infoWindow = new AMap.InfoWindow({
      offset: new AMap.Pixel(0, -30),
      isCustom: true,
      autoMove: true,
    })

    addMarkers()
  } catch (error) {
    console.error('地图初始化失败:', error)
  }
}

function addMarkers() {
  clearMarkers()

  const persons = personsWithTomb.value.filter(p => p.tomb_lng && p.tomb_lat)
  if (persons.length === 0) return

  persons.forEach(person => {
    const marker = new AMap.Marker({
      position: [person.tomb_lng, person.tomb_lat],
      title: person.name,
    })

    marker.on('mouseover', () => {
      const content = `
        <div class="marker-tooltip">
          <strong>${person.name}</strong>
          <p>${person.tomb_address}</p>
        </div>
      `
      infoWindow.setContent(content)
      infoWindow.open(mapInstance, marker.getPosition())
    })

    marker.on('mouseout', () => {
      infoWindow.close()
    })

    marker.on('click', () => {
      activeMarkerId.value = person.id
      showDetailDialog(person)
    })

    mapInstance.add(marker)
    markersMap[person.id] = marker
  })

  if (persons.length > 0) {
    mapInstance.setFitView(Object.values(markersMap))
  }
}

function clearMarkers() {
  Object.values(markersMap).forEach(marker => mapInstance.remove(marker))
  markersMap = {}
}

function focusMarker(person) {
  const marker = markersMap[person.id]
  if (marker) {
    mapInstance.setCenter(marker.getPosition())
    mapInstance.setZoom(15)
    activeMarkerId.value = person.id
    marker.emit('mouseover')
  }
}

function showDetailDialog(person) {
  const detailHtml = `
    <div class="marker-detail">
      <h3>${person.name}</h3>
      <table>        
        <tr><td>墓地地址</td><td>${person.tomb_address || '-'}</td></tr>
        <tr><td>生卒日期</td><td>${person.birth_date || '-'} ~ ${person.death_date || '-'}</td></tr>
        <tr><td>字</td><td>${person.zi || '-'}</td></tr>
        <tr><td>号</td><td>${person.hao || '-'}</td></tr>
      </table>
    </div>
  `

  const AMap = window.AMap
  const dialog = new AMap.InfoWindow({
    content: detailHtml,
    offset: new AMap.Pixel(0, -30),
    autoMove: true,
  })

  dialog.open(mapInstance, markersMap[person.id].getPosition())
}

onUnmounted(() => {
  window.removeEventListener('resize', handleWindowResize)
  disableMapClick()
  if (mapInstance) {
    mapInstance.destroy()
    mapInstance = null
  }
})
</script>

<style scoped>
.map-dashboard-page {
  height: calc(100vh - 60px);
  height: calc(100svh - 60px);
  display: flex;
  flex-direction: column;
  max-width: 1400px;
  margin: 0 auto;
  width: 100%;
  padding: var(--space-3);
}

.map-content {
  display: flex;
  gap: var(--space-4);
  height: calc(100vh - 100px);
  height: calc(100svh - 100px);
  min-height: 500px;
}

.map-sidebar {
  width: 280px;
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
  border: 1px solid rgba(196, 148, 100, .35);
  border-radius: 2px;
  display: flex;
  flex-direction: column;
}

.sidebar-search {
  padding: var(--space-3);
  border-bottom: 1px solid #e5e7eb;
}

.sidebar-list {
  flex: 1;
  overflow-y: auto;
  padding: var(--space-2);
}

.list-item {
  padding: var(--space-3);
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.list-item:hover {
  background-color: rgba(196, 148, 100, .1);
}

.list-item.active {
  background-color: rgba(196, 148, 100, .16);
  box-shadow: inset 2px 0 0 var(--color-cinnabar);
}

.item-name {
  font-size: var(--text-base);
  font-weight: 600;
  font-family: "Noto Serif SC", "Source Han Serif SC", "SimSun", serif;
  color: var(--color-ink);
  display: block;
}

.item-address {
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
  display: block;
  margin-top: var(--space-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty-hint {
  text-align: center;
  padding: var(--space-6);
  color: #9ca3af;
}

.hint-text {
  font-size: var(--text-sm);
  margin-top: var(--space-2);
}

.map-container {
  flex: 1;
  border-radius: 2px;
  overflow: hidden;
  border: 1px solid rgba(196, 148, 100, .35);
  position: relative;
}

.map-toolbar {
  position: absolute;
  top: var(--space-3);
  right: var(--space-3);
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: var(--space-1);
  background-color: var(--color-paper);
  background-image: var(--xuan-fiber);
  background-blend-mode: multiply;
  border: 1px solid rgba(196, 148, 100, .4);
  border-radius: 2px;
  padding: var(--space-1);
  box-shadow: 0 2px 8px rgba(74, 58, 38, .14);
}

.toolbar-btn {
  border: none;
  background: transparent;
  padding: var(--space-2) var(--space-3);
  border-radius: 2px;
  font-size: var(--text-sm);
  color: var(--color-ink);
  cursor: pointer;
  transition: background-color 0.2s;
  white-space: nowrap;
}

.toolbar-btn:hover {
  background-color: rgba(196, 148, 100, .14);
}

.toolbar-btn.active {
  background-color: var(--color-cinnabar);
  color: white;
}

.toolbar-divider {
  width: 1px;
  height: 20px;
  background-color: rgba(196, 148, 100, .35);
}

:deep(.map-container .amap-container) {
  width: 100% !important;
  height: 100% !important;
}

.map-container.pick-mode {
  border-color: var(--color-cinnabar);
}

.map-container.pick-mode::after {
  content: '点击地图选择位置';
  position: absolute;
  top: var(--space-2);
  left: 50%;
  transform: translateX(-50%);
  background: var(--color-cinnabar);
  color: white;
  padding: var(--space-1) var(--space-4);
  border-radius: 2px;
  font-size: var(--text-sm);
  z-index: 1000;
  pointer-events: none;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateX(-50%) translateY(-8px); }
  to { opacity: 1; transform: translateX(-50%) translateY(0); }
}

:deep(.pick-dialog) {
  max-height: 60vh;
}

.picked-info {
  background: var(--color-paper);
  border: 1px solid rgba(196, 148, 100, .3);
  border-radius: 2px;
  padding: var(--space-3);
  margin-bottom: var(--space-4);
}

.picked-info p {
  margin: var(--space-1) 0;
  font-size: var(--text-sm);
  color: #374151;
}

.person-selector {
  margin-bottom: var(--space-4);
}

.person-list {
  max-height: 300px;
  overflow-y: auto;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
}

.person-option {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  cursor: pointer;
  transition: background-color 0.2s;
  border-bottom: 1px solid rgba(196, 148, 100, .18);
}

.person-option:last-child {
  border-bottom: none;
}

.person-option:hover {
  background-color: rgba(196, 148, 100, .1);
}

.person-option.selected {
  background-color: rgba(196, 148, 100, .16);
}

.person-name {
  flex: 1;
  font-size: var(--text-sm);
  color: var(--color-ink);
}

.person-gen {
  font-size: var(--text-xs);
  color: #9ca3af;
}

.empty-person {
  padding: var(--space-4);
  text-align: center;
  color: #9ca3af;
  font-size: var(--text-sm);
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
  padding-top: var(--space-3);
  border-top: 1px solid #e5e7eb;
}

:deep(.marker-tooltip) {
  padding: var(--space-2);
  background: var(--color-surface-glass);
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

:deep(.marker-tooltip strong) {
  font-size: var(--text-base);
  color: var(--color-ink);
}

:deep(.marker-tooltip p) {
  font-size: var(--text-sm);
  color: #6b7280;
  margin: var(--space-1) 0 0;
}

:deep(.marker-detail) {
  padding: var(--space-3);
  background: var(--color-surface-glass);
  border-radius: 8px;
  max-width: 300px;
}

:deep(.marker-detail h3) {
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-ink);
  margin: 0 0 var(--space-3);
}

:deep(.marker-detail table) {
  width: 100%;
  border-collapse: collapse;
}

:deep(.marker-detail td) {
  padding: var(--space-2) 0;
  border-bottom: 1px solid #e5e7eb;
  font-size: var(--text-sm);
}

:deep(.marker-detail td:first-child) {
  color: #6b7280;
  width: 80px;
}

:deep(.marker-detail td:last-child) {
  color: var(--color-ink);
}

/* 手机端阅读：地图置顶占主视野，人员清单下沉为横向可滑动卡片；隐藏选点编辑入口 */
@media (max-width: 768px) {
  .map-dashboard-page { padding: var(--space-2); }
  .map-content {
    flex-direction: column-reverse;
    height: 100%;
    min-height: 0;
    gap: var(--space-2);
  }
  .map-container { flex: 1 1 auto; min-height: 46vh; }
  .map-sidebar { flex: 0 0 auto; width: 100%; }
  .sidebar-search { padding: var(--space-2); border-bottom: 1px solid rgba(196, 148, 100, .24); }
  .sidebar-list {
    display: flex;
    gap: var(--space-2);
    overflow-x: auto;
    overflow-y: hidden;
    padding: var(--space-2);
    scrollbar-width: none;
  }
  .sidebar-list::-webkit-scrollbar { display: none; }
  .list-item {
    flex: 0 0 auto;
    width: 148px;
    padding: var(--space-2) var(--space-3);
    border: 1px solid rgba(196, 148, 100, .28);
    border-radius: 2px;
  }
  .list-item.active {
    border-color: rgba(166, 58, 46, .5);
  }
  .item-name { font-size: var(--text-sm); }
  .item-address { font-size: 12px; }
  .empty-hint { padding: var(--space-3); }
  .map-toolbar { top: var(--space-2); right: var(--space-2); }
  .toolbar-btn { min-height: 40px; padding: 0 var(--space-3); }
  .pick-toolbar-btn, .toolbar-divider { display: none; }
  :deep(.pick-dialog) { max-height: 70vh; }
  .person-list { max-height: 40vh; }
}
</style>
