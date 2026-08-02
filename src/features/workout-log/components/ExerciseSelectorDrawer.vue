<script setup lang="ts">
import { useModuleSyncMode } from '@/core/offline/useModuleSyncMode'
import { SystemModuleCode } from '@/core/types'
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import { resolveApiUrl } from '@/core/utils/url'
import { resolveExercisePartIcon } from '@/features/exercise-library/constants/exercisePartIcons'
import { useExerciseCatalogSync } from '@/features/exercise-library/composables/useExerciseCatalogSync'
import { mirrorToExerciseItem } from '@/features/exercise-library/offline/mirrorToItem'
import type {
  CreateExerciseData,
  ExerciseItem,
  ExerciseScope,
} from '@/features/exercise-library/types'
import { useAuthStore } from '@/stores/auth'

/** 優先顯示動作本身上傳的圖片，同 ExerciseCard.vue／ExerciseListItem.vue 的慣例；沒有才退回部位圖示 */
const exerciseListIcon = (ex: ExerciseItem) =>
  ex.image_url ? resolveApiUrl(ex.image_url) : resolveExercisePartIcon(ex.part)
const exerciseListIconIsImage = (ex: ExerciseItem) => isIconImageUrlString(exerciseListIcon(ex))

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'select', item: ExerciseItem): void
}>()

// 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(
  SystemModuleCode.EXERCISE_LIB,
)
const authStore = useAuthStore()
const exerciseSync = useExerciseCatalogSync()

const {
  exerciseList: onlineExerciseList,
  queryParams: onlineQueryParams,
  fetchExercises: onlineFetchExercises,
  isLoading: onlineIsLoading,
  totalItems: onlineTotalItems,
  changePage: onlineChangePage,
  handleSearch: onlineHandleSearch,
  showFormDialog,
  isFormSubmitting: onlineIsFormSubmitting,
  openCreate,
  submitForm: onlineSubmitForm,
} = useExerciseList()

// 本機優先分流：離線挑選動作（案例 A）直接查本地目錄快取，不打 API。
// 部位快篩／關鍵字搜尋共用 keyword 欄位是既有 API contract 限制，本機這邊沿用同一套語意。
const localAll = ref<ExerciseItem[]>([])
const localLoading = ref(false)
const localFormSubmitting = ref(false)
const localQueryParams = reactive<{
  keyword: string
  page: number
  per_page: number
  scope: ExerciseScope
}>({
  keyword: '',
  page: 1,
  per_page: 12,
  scope: 'smart',
})

const refreshLocal = async (): Promise<void> => {
  localLoading.value = true
  try {
    const records = localQueryParams.keyword
      ? await exerciseSync.searchOffline(localQueryParams.keyword)
      : await exerciseSync.listOffline()
    localAll.value = records.map(mirrorToExerciseItem)
  } finally {
    localLoading.value = false
  }
}

/** creator_id 為 null：本機手打尚未推送的自訂動作，一律視為「我的」 */
const isMineLocally = (ex: ExerciseItem): boolean =>
  ex.creator_id === (authStore.user?.id ?? null) || ex.creator_id === null

const scopedLocalList = computed<ExerciseItem[]>(() => {
  if (localQueryParams.scope === 'mine') return localAll.value.filter(isMineLocally)
  if (localQueryParams.scope === 'all') return localAll.value.filter((ex) => ex.is_public)
  const mine = localAll.value.filter(isMineLocally)
  const publicOnes = localAll.value.filter((ex) => ex.is_public && !isMineLocally(ex))
  return [...mine, ...publicOnes]
})

const localTotalItems = computed(() => scopedLocalList.value.length)
const localExerciseList = computed<ExerciseItem[]>(() => {
  const perPage = localQueryParams.per_page
  const start = (localQueryParams.page - 1) * perPage
  return scopedLocalList.value.slice(start, start + perPage)
})

const localFetchExercises = async (): Promise<void> => {
  await refreshLocal()
}
const localHandleSearch = (): void => {
  localQueryParams.page = 1
  void refreshLocal()
}
const localChangePage = (page: number): void => {
  localQueryParams.page = page
}
const localSubmitForm = async (data: CreateExerciseData): Promise<void> => {
  localFormSubmitting.value = true
  try {
    await exerciseSync.createOffline({
      name: data.name,
      part: data.part ?? null,
      exerciseType: data.exercise_type ?? null,
      description: data.description ?? null,
    })
    showFormDialog.value = false
    await refreshLocal()
    ElMessage.success('動作已新增（本機儲存，未同步）')
  } finally {
    localFormSubmitting.value = false
  }
}

const exerciseList = computed(() =>
  shouldUseLocalMirror.value ? localExerciseList.value : onlineExerciseList.value,
)
const queryParams = shouldUseLocalMirror.value ? localQueryParams : onlineQueryParams
const isLoading = computed(() =>
  shouldUseLocalMirror.value ? localLoading.value : onlineIsLoading.value,
)
const totalItems = computed(() =>
  shouldUseLocalMirror.value ? localTotalItems.value : onlineTotalItems.value,
)
const isFormSubmitting = computed(() =>
  shouldUseLocalMirror.value ? localFormSubmitting.value : onlineIsFormSubmitting.value,
)

const fetchExercises = async (): Promise<void> => {
  if (shouldUseLocalMirror.value) {
    await localFetchExercises()
    return
  }
  await onlineFetchExercises()
}
const handleSearch = (): void => {
  if (shouldUseLocalMirror.value) {
    localHandleSearch()
    return
  }
  onlineHandleSearch()
}
const changePage = (page: number): void => {
  if (shouldUseLocalMirror.value) {
    localChangePage(page)
    return
  }
  onlineChangePage(page)
}
const submitForm = async (data: CreateExerciseData): Promise<void> => {
  if (shouldUseLocalMirror.value) {
    await localSubmitForm(data)
    return
  }
  await onlineSubmitForm(data)
}

const BODY_PARTS = [
  { label: '全部', value: '' },
  { label: '胸', value: '胸' },
  { label: '背', value: '背' },
  { label: '腿', value: '腿' },
  { label: '肩', value: '肩' },
  { label: '手', value: '手' },
  { label: '核心', value: '核心' },
  { label: '有氧', value: '有氧' },
]

const SCOPE_CONFIG: Record<ExerciseScope, { label: string; desc: string; placeholder: string }> = {
  smart: { label: '✨ 智慧', desc: '優先顯示我的動作', placeholder: '搜尋動作...' },
  mine: { label: '👤 我的', desc: '只顯示我的自訂動作', placeholder: '搜尋我的私房動作...' },
  all: { label: '🌐 全部', desc: '搜尋完整資料庫', placeholder: '搜尋完整資料庫...' },
}

const { schedule, flush } = useDebouncedCallback(() => {
  void handleSearch()
})

const triggerSearch = (immediate = false): void => {
  if (immediate) {
    flush()
  } else {
    schedule()
  }
}

const onKeywordInput = (val: string): void => {
  queryParams.keyword = val
  triggerSearch(val === '')
}

const handleChipClick = (part: string): void => {
  if (queryParams.keyword === part) return
  queryParams.keyword = part
  triggerSearch(true)
}

const handleToggleScope = (): void => {
  const scopes: ExerciseScope[] = ['smart', 'mine', 'all']
  const currentIdx = scopes.indexOf(queryParams.scope || 'smart')
  queryParams.scope = scopes[(currentIdx + 1) % 3] as ExerciseScope
  triggerSearch(true)
}

watch(
  () => props.visible,
  (val) => {
    if (val) {
      queryParams.keyword = ''
      queryParams.page = 1
      queryParams.scope = 'smart'
      void fetchExercises()
    }
  },
)

const handleSelect = (ex: ExerciseItem): void => {
  emit('select', ex)
}

const close = (): void => {
  emit('update:visible', false)
}
</script>

<template>
  <el-drawer
    :model-value="visible"
    @update:model-value="close"
    direction="btt"
    size="85%"
    :with-header="false"
    append-to-body
    class="w-full! md:w-125! left-auto! right-0! rounded-t-4xl! no-header-drawer bg-gray-50! dark:bg-zinc-950!"
  >
    <div class="flex flex-col h-full">
      <div class="flex-none bg-white dark:bg-zinc-900 rounded-t-4xl rounded-b-3xl shadow-sm z-20">
        <div class="flex items-center justify-between px-6 pt-5 pb-2">
          <button
            type="button"
            aria-label="關閉動作選擇"
            @click="close"
            class="p-2 -ml-2 rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-500 hover:bg-gray-200 transition-colors"
          >
            <el-icon class="text-xl"><i-ep-close /></el-icon>
          </button>
          <h2 class="font-bold text-lg text-gray-800 dark:text-white">選擇訓練動作</h2>
          <button
            type="button"
            @click="openCreate"
            class="text-indigo-600 dark:text-indigo-400 font-bold text-sm px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 transition-all active:scale-95"
          >
            + 自定義
          </button>
        </div>

        <div class="mb-3">
          <BaseListToolbar
            :keyword="queryParams.keyword || ''"
            :placeholder="SCOPE_CONFIG[queryParams.scope || 'smart'].placeholder"
            :show-view-mode="false"
            class="bg-black/5! dark:bg-white/5! border-none! p-1! rounded-2xl!"
            @update:keyword="onKeywordInput"
            @search="triggerSearch(true)"
          >
            <template #search-append>
              <button
                type="button"
                :aria-label="`切換動作範圍，目前為 ${SCOPE_CONFIG[queryParams.scope || 'smart'].label}`"
                class="text-[10px] font-black px-2 py-1 rounded-lg bg-white/80 dark:bg-zinc-800 shadow-sm text-gray-500 uppercase tracking-tighter"
                @click="handleToggleScope"
              >
                {{ SCOPE_CONFIG[queryParams.scope || 'smart'].label }}
              </button>
            </template>
            <template #actions><span /></template>
          </BaseListToolbar>
        </div>

        <div class="flex gap-2 overflow-x-auto pb-3 no-scrollbar">
          <button
            v-for="part in BODY_PARTS"
            :key="part.label"
            type="button"
            @click="handleChipClick(part.value)"
            class="px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap border active:scale-95"
            :class="
              queryParams.keyword === part.value ||
              (part.value === '' && queryParams.keyword === '')
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-500/30'
                : 'bg-white/50 dark:bg-white/5 text-gray-500 border-black/5 dark:border-white/5 hover:border-gray-300'
            "
          >
            {{ part.label }}
          </button>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto px-5 py-6 custom-scrollbar">
        <div v-if="isLoading" class="flex flex-col items-center justify-center py-20">
          <div
            class="animate-spin w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full mb-4"
          ></div>
          <p class="text-xs text-gray-400">正在搜尋動作庫...</p>
        </div>

        <div v-else-if="exerciseList.length > 0" class="space-y-4">
          <div
            class="bg-white dark:bg-zinc-900 rounded-3xl border border-gray-100 dark:border-zinc-800 overflow-hidden shadow-sm"
          >
            <BaseListItem
              v-for="ex in exerciseList"
              :key="ex.id"
              role="button"
              tabindex="0"
              :aria-label="`加入動作 ${ex.name}`"
              class="cursor-pointer hover:bg-indigo-500/10 active:opacity-70 last:border-0 border-b border-gray-50 dark:border-zinc-800/50"
              @click="handleSelect(ex)"
              @keydown.enter.prevent="handleSelect(ex)"
              @keydown.space.prevent="handleSelect(ex)"
            >
              <template #prefix>
                <div
                  class="w-10 h-10 rounded-full bg-indigo-500/10 flex items-center justify-center text-lg overflow-hidden shrink-0"
                >
                  <img
                    v-if="exerciseListIconIsImage(ex)"
                    :src="exerciseListIcon(ex)"
                    alt=""
                    class="h-full w-full object-contain p-0.5"
                  />
                  <span v-else>{{ exerciseListIcon(ex) }}</span>
                </div>
              </template>
              <div>
                <div class="font-bold text-gray-800 dark:text-white">{{ ex.name }}</div>
                <div
                  class="flex items-center gap-2 text-[10px] text-gray-400 mt-1 uppercase font-bold tracking-tight"
                >
                  <span class="bg-black/5 dark:bg-white/5 px-1.5 py-0.5 rounded">{{
                    ex.part || '全身'
                  }}</span>
                  <span class="opacity-30">/</span>
                  <span>{{ ex.exercise_type || '自由重量' }}</span>
                </div>
              </div>
              <template #suffix>
                <el-icon class="text-gray-300"><i-ep-plus /></el-icon>
              </template>
            </BaseListItem>
          </div>
        </div>

        <div v-else class="text-center py-20 grayscale opacity-30">
          <div class="text-6xl mb-4">🏋️</div>
          <p class="text-gray-500 font-medium">找不到相關動作</p>
          <button
            type="button"
            @click="openCreate"
            class="mt-2 text-indigo-600 text-sm font-bold hover:underline"
          >
            建立新動作？
          </button>
        </div>

        <div
          v-if="exerciseList.length > 0 && totalItems > (queryParams.per_page || 12)"
          class="flex justify-center pt-8 pb-10"
        >
          <el-pagination
            layout="prev, pager, next"
            size="small"
            background
            :total="totalItems"
            :page-size="queryParams.per_page"
            :current-page="queryParams.page"
            @current-change="changePage"
          />
        </div>
      </div>
    </div>

    <ExerciseFormDialog
      v-model="showFormDialog"
      :edit-data="null"
      :loading="isFormSubmitting"
      @submit="submitForm"
    />
  </el-drawer>
</template>

<style scoped>
:deep(.el-drawer__body) {
  padding: 0;
}
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.1);
  border-radius: 10px;
}
.dark .custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.1);
}
</style>
