/**
 * 食物庫管理頁（FoodLibraryView）專用：本機優先讀取分流，比照
 * useDietLogManagerFlow.ts／ExerciseSelectorDrawer.vue 已驗證過的寫法。
 * useFoodList 本身維持純線上行為不變（useDietLogManagerFlow 等既有消費者仍直接使用它）。
 */
import type { ComputedRef, Ref } from 'vue'

import { useModuleSyncMode } from '@/core/offline/useModuleSyncMode'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { mirrorToFoodItem } from '../offline/mirrorToItem'
import type { CreateFoodData, FoodItem, FoodQueryParams } from '../types'

export interface UseFoodLibraryPageReturn {
  isLoading: Ref<boolean>
  foodList: Ref<FoodItem[]>
  totalItems: Ref<number>
  queryParams: FoodQueryParams
  fetchFoods: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  handleDelete: (id: number) => Promise<boolean | void>
  showFormDialog: Ref<boolean>
  editingFood: Ref<FoodItem | null>
  isFormSubmitting: Ref<boolean>
  openCreate: () => void
  openEdit: (food: FoodItem) => void
  submitForm: (data: CreateFoodData) => Promise<void>
  /** 瀏覽器實際連線狀態，僅供 UI 顯示原因用 */
  isOnline: Ref<boolean>
  /** 裝置是否為已安裝的 PWA standalone；手動同步按鈕只在這裡是 true 時才該顯示 */
  isPwaStandalone: Ref<boolean>
  isSyncing: Ref<boolean>
  /** 目前是否讀本機目錄快取（離線、或使用者關閉同步開關時強制為 true） */
  shouldReadLocalMirror: ComputedRef<boolean>
  syncNow: () => Promise<void>
}

export function useFoodLibraryPage(): UseFoodLibraryPageReturn {
  // 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
  const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(
    SystemModuleCode.FOOD_LIB,
  )
  const authStore = useAuthStore()
  const foodSync = useFoodCatalogSync()

  const {
    foodList: onlineFoodList,
    totalItems: onlineTotalItems,
    queryParams: onlineQueryParams,
    fetchFoods: onlineFetchFoods,
    handleSearch: onlineHandleSearch,
    changePage: onlineChangePage,
    handleDelete: onlineHandleDelete,
    isLoading: onlineIsLoading,
    showFormDialog,
    editingFood,
    isFormSubmitting: onlineIsFormSubmitting,
    openCreate,
    openEdit: onlineOpenEdit,
    submitForm: onlineSubmitForm,
  } = useFoodList()

  // 本機優先分流：離線瀏覽食物庫直接查本地目錄快取，不打 API。
  const localAll = ref<FoodItem[]>([])
  const localLoading = ref(false)
  const localFormSubmitting = ref(false)
  const localQueryParams = reactive<FoodQueryParams>({
    keyword: '',
    page: 1,
    per_page: 12,
    scope: 'smart',
  })

  const refreshLocal = async (): Promise<void> => {
    localLoading.value = true
    try {
      const records = localQueryParams.keyword
        ? await foodSync.searchOffline(localQueryParams.keyword)
        : await foodSync.listOffline()
      localAll.value = records.map(mirrorToFoodItem)
    } finally {
      localLoading.value = false
    }
  }

  /** creator_id 為 null：本機手打尚未推送的自訂食物，一律視為「我的」 */
  const isMineLocally = (food: FoodItem): boolean =>
    food.creator_id === (authStore.user?.id ?? null) || food.creator_id === null

  const scopedLocalList = computed<FoodItem[]>(() => {
    if (localQueryParams.scope === 'mine') return localAll.value.filter(isMineLocally)
    if (localQueryParams.scope === 'all') return localAll.value.filter((food) => food.is_public)
    const mine = localAll.value.filter(isMineLocally)
    const publicOnes = localAll.value.filter((food) => food.is_public && !isMineLocally(food))
    return [...mine, ...publicOnes]
  })

  const localTotalItems = computed(() => scopedLocalList.value.length)
  const localFoodList = computed<FoodItem[]>(() => {
    const perPage = localQueryParams.per_page ?? 12
    const page = localQueryParams.page ?? 1
    const start = (page - 1) * perPage
    return scopedLocalList.value.slice(start, start + perPage)
  })

  const localSubmitForm = async (data: CreateFoodData): Promise<void> => {
    localFormSubmitting.value = true
    try {
      await foodSync.createOffline({
        name: data.name,
        brand: data.brand ?? null,
        description: data.description ?? null,
        servingAmount: data.serving_amount ?? 1,
        servingUnit: data.serving_unit ?? 'g',
        totalServings: data.total_servings ?? 1,
        calories: data.calories,
        protein: data.protein,
        fat: data.fat,
        carbohydrates: data.carbohydrates,
        saturatedFat: data.saturated_fat ?? null,
        transFat: data.trans_fat ?? null,
        sugar: data.sugar ?? null,
        fiber: data.fiber ?? null,
        sodium: data.sodium ?? null,
      })
      showFormDialog.value = false
      await refreshLocal()
      ElMessage.success('食物已新增（本機儲存，未同步）')
    } finally {
      localFormSubmitting.value = false
    }
  }

  const foodList = computed(() =>
    shouldUseLocalMirror.value ? localFoodList.value : onlineFoodList.value,
  )
  const totalItems = computed(() =>
    shouldUseLocalMirror.value ? localTotalItems.value : onlineTotalItems.value,
  )
  const queryParams = useModeSwitchedReactive(
    () => shouldUseLocalMirror.value,
    localQueryParams,
    onlineQueryParams,
  )
  const isLoading = computed(() =>
    shouldUseLocalMirror.value ? localLoading.value : onlineIsLoading.value,
  )
  const isFormSubmitting = computed(() =>
    shouldUseLocalMirror.value ? localFormSubmitting.value : onlineIsFormSubmitting.value,
  )

  const fetchFoods = async (): Promise<void> => {
    if (shouldUseLocalMirror.value) {
      await refreshLocal()
      return
    }
    await onlineFetchFoods()
  }
  const handleSearch = (): void => {
    if (shouldUseLocalMirror.value) {
      localQueryParams.page = 1
      void refreshLocal()
      return
    }
    onlineHandleSearch()
  }
  const changePage = (page: number): void => {
    if (shouldUseLocalMirror.value) {
      localQueryParams.page = page
      return
    }
    onlineChangePage(page)
  }

  const openEdit = (food: FoodItem): void => {
    if (shouldUseLocalMirror.value) {
      ElMessage.info('離線瀏覽中，暫不支援編輯，請連線後再試')
      return
    }
    onlineOpenEdit(food)
  }

  const handleDelete = (id: number): Promise<boolean | void> => {
    if (shouldUseLocalMirror.value) {
      ElMessage.info('離線瀏覽中，暫不支援刪除，請連線後再試')
      return Promise.resolve(false)
    }
    return onlineHandleDelete(id)
  }

  const submitForm = async (data: CreateFoodData): Promise<void> => {
    if (shouldUseLocalMirror.value && !editingFood.value) {
      await localSubmitForm(data)
      return
    }
    await onlineSubmitForm(data)
  }

  onMounted(() => {
    void fetchFoods()
  })

  return {
    isLoading,
    foodList,
    totalItems,
    queryParams,
    fetchFoods,
    handleSearch,
    changePage,
    handleDelete,
    showFormDialog,
    editingFood,
    isFormSubmitting,
    openCreate,
    openEdit,
    submitForm,
    isOnline: foodSync.isOnline,
    isPwaStandalone: foodSync.isPwaStandalone,
    isSyncing: foodSync.isSyncing,
    shouldReadLocalMirror: shouldUseLocalMirror,
    syncNow: foodSync.syncNow,
  }
}
