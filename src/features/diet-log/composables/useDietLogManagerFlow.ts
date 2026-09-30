import type { ComputedRef, Ref } from 'vue'

import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import { resolveCatalogScopeClientUuids } from '@/offline/mirror/catalogScope'
import { SystemModuleCode } from '@/core/types'
import { useFoodCatalogSync } from '@/features/food-library/composables/useFoodCatalogSync'
import { useFoodImageUpload } from '@/features/food-library/composables/useFoodImageUpload'
import { updateImageUrl } from '@/features/food-library/offline/mirrorRepository'
import { mirrorToFoodItem } from '@/features/food-library/offline/mirrorToItem'
import type { FoodCatalogMirrorRecord } from '@/features/food-library/offline/types'
import type { FoodItem, FoodQueryParams, CreateFoodData } from '@/features/food-library/types'
import type { BasketItem, BatchCreateDietLogData, MealType } from '../types'
import { useDietBasket } from './useDietBasket'

export interface UseDietLogManagerFlowOptions {
  createBatchLog: (data: BatchCreateDietLogData) => Promise<boolean>
  recordDate: Ref<string>
  onSuccess: () => void | Promise<void>
}

export interface UseDietLogManagerFlowReturn {
  isManagerVisible: Ref<boolean>
  activeMealType: Ref<MealType>
  openAddDialog: (mealType: MealType) => void
  closeDrawer: () => void
  foodList: Ref<FoodItem[]>
  queryParams: FoodQueryParams
  isLoading: Ref<boolean>
  totalItems: Ref<number>
  changePage: (page: number) => void
  dietSearchKeywords: ComputedRef<string[]>
  basket: Ref<BasketItem[]>
  isBasketFull: ComputedRef<boolean>
  basketTotalCalories: ComputedRef<number>
  isBasketExpanded: Ref<boolean>
  isSubmitting: Ref<boolean>
  showFormDialog: Ref<boolean>
  isFormSubmitting: Ref<boolean>
  onKeywordInput: (val: string) => void
  handleClearKeyword: () => void
  handleKeywordChipSelect: (keyword: string) => void
  handleAddToBasket: (food: FoodItem) => void
  removeFromBasket: (index: number) => void
  updateBasketServing: (index: number, servingCount: number) => void
  handleBatchSave: () => Promise<void>
  openCreateDialog: () => void
  /** 自訂新增的表單能不能一併附代表圖片（有 FOOD_LIB＋FILES 權限，且這次新增會先打 API） */
  canAttachFoodImage: ComputedRef<boolean>
  /** imageFile：自訂新增時一併選的代表圖片，建立成功後綁到公開根項目 */
  submitFoodForm: (data: CreateFoodData, imageFile?: File | null) => Promise<void>
}

export function useDietLogManagerFlow(
  options: UseDietLogManagerFlowOptions,
): UseDietLogManagerFlowReturn {
  const { createBatchLog, recordDate, onSuccess } = options

  const isManagerVisible = ref(false)
  const activeMealType = ref<MealType>('breakfast')

  // 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
  const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(
    SystemModuleCode.FOOD_LIB,
  )
  const foodSync = useFoodCatalogSync()

  const {
    foodList: onlineFoodList,
    queryParams: onlineQueryParams,
    handleSearch: onlineHandleSearch,
    isLoading: onlineIsLoading,
    fetchFoods: onlineFetchFoods,
    totalItems: onlineTotalItems,
    changePage: onlineChangePage,
    showFormDialog,
    isFormSubmitting: onlineIsFormSubmitting,
    openCreate,
    submitForm: onlineSubmitForm,
  } = useFoodList()

  const { uploadImage } = useFoodImageUpload(onlineFoodList)
  const { canCreateOnline, createLocalFirst } = useCatalogLocalFirstCreate({
    moduleCode: SystemModuleCode.FOOD_LIB,
    itemLabel: '食物',
    createOffline: foodSync.createOffline,
    createOnlineFirst: foodSync.createOnlineFirst,
    uploadImage,
    updateImageUrl,
  })
  const { canAttachImageOnCreate: canAttachFoodImage, attachImageToCreated } =
    useCatalogCreateImageAttach({
      moduleCode: SystemModuleCode.FOOD_LIB,
      isLocalCreate: () => shouldUseLocalMirror.value && !canCreateOnline.value,
      uploadImage,
      refresh: onlineFetchFoods,
    })

  // 本機優先分流：離線挑選食物（案例 A）直接查本地目錄快取，不打 API。比照
  // ExerciseSelectorDrawer.vue 的做法，關鍵字搜尋/部位快篩共用 keyword 欄位是既有 API contract 限制。
  // 保留原始 record（而非只留映射後的 FoodItem），smart scope 排除「已 fork 過的公開來源」
  // 需要 serverId／parentId，FoodItem.id 是 localIdFromClientUuid 產生的合成值，對不上這兩個
  // 真實伺服器欄位。比照 useFoodLibraryPage.ts 已驗證過的寫法。
  const localAllRecords = ref<FoodCatalogMirrorRecord[]>([])
  const localAll = computed<FoodItem[]>(() => localAllRecords.value.map(mirrorToFoodItem))
  const localLoading = ref(false)
  const localFormSubmitting = ref(false)
  const localQueryParams = reactive<FoodQueryParams>({
    keyword: '',
    page: 1,
    per_page: 12,
    scope: 'smart',
    sort_by: 'updated_at',
    order: 'desc',
  })

  // latest-wins：舊查詢較晚回應時不覆蓋最新結果／loading（L-089）
  let localRefreshGeneration = 0
  const refreshLocal = async (): Promise<void> => {
    const generation = ++localRefreshGeneration
    localLoading.value = true
    try {
      const records = localQueryParams.keyword
        ? await foodSync.searchOffline(localQueryParams.keyword)
        : await foodSync.listOffline()
      if (generation !== localRefreshGeneration) return
      localAllRecords.value = records
    } finally {
      if (generation === localRefreshGeneration) localLoading.value = false
    }
  }

  const authStore = useAuthStore()

  const scopedClientUuids = computed<Set<string>>(() =>
    resolveCatalogScopeClientUuids(
      localAllRecords.value,
      localQueryParams.scope,
      authStore.user?.id,
    ),
  )

  /**
   * 本機優先模式的排序，比照 useFoodLibraryPage.ts 的 sortLocalFoodList：飲食紀錄新增框沒有
   * 排序 UI，固定用 queryParams 預設值（updated_at desc），確保跟食物庫預設排序一致。
   */
  const sortLocalFoodList = (list: FoodItem[]): FoodItem[] => {
    const direction = localQueryParams.order === 'asc' ? 1 : -1
    const sortBy = localQueryParams.sort_by
    if (
      sortBy === 'calories' ||
      sortBy === 'protein' ||
      sortBy === 'fat' ||
      sortBy === 'carbohydrates'
    ) {
      return [...list].sort((a, b) => (a[sortBy] - b[sortBy]) * direction)
    }
    return [...list].sort((a, b) => {
      const av = a.updated_at || ''
      const bv = b.updated_at || ''
      if (av === bv) return 0
      return (av > bv ? 1 : -1) * direction
    })
  }

  const scopedLocalList = computed<FoodItem[]>(() =>
    sortLocalFoodList(
      localAll.value.filter((food) => scopedClientUuids.value.has(food.client_uuid)),
    ),
  )

  const localTotalItems = computed(() => scopedLocalList.value.length)
  const localFoodList = computed<FoodItem[]>(() => {
    const perPage = localQueryParams.per_page ?? 12
    const page = localQueryParams.page ?? 1
    const start = (page - 1) * perPage
    return scopedLocalList.value.slice(start, start + perPage)
  })

  const localFetchFoods = async (): Promise<void> => {
    await refreshLocal()
  }
  const localHandleSearch = (): void => {
    localQueryParams.page = 1
    void refreshLocal()
  }
  const localChangePage = (page: number): void => {
    localQueryParams.page = page
  }
  /** 本機優先模式的新增：連線正常先打 API（可一併附圖），離線才存本機草稿，見 useCatalogLocalFirstCreate */
  const localSubmitForm = async (data: CreateFoodData, imageFile?: File | null): Promise<void> => {
    localFormSubmitting.value = true
    try {
      const input = {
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
      }
      const created = await createLocalFirst(input, canAttachFoodImage.value ? imageFile : null)
      if (!created) return
      showFormDialog.value = false
      await refreshLocal()
    } finally {
      localFormSubmitting.value = false
    }
  }

  const foodList = computed(() =>
    shouldUseLocalMirror.value ? localFoodList.value : onlineFoodList.value,
  )
  const queryParams = useModeSwitchedReactive(
    () => shouldUseLocalMirror.value,
    localQueryParams,
    onlineQueryParams,
  )
  const isLoading = computed(() =>
    shouldUseLocalMirror.value ? localLoading.value : onlineIsLoading.value,
  )
  const totalItems = computed(() =>
    shouldUseLocalMirror.value ? localTotalItems.value : onlineTotalItems.value,
  )
  const isFormSubmitting = computed(() =>
    shouldUseLocalMirror.value ? localFormSubmitting.value : onlineIsFormSubmitting.value,
  )

  const fetchFoods = async (): Promise<void> => {
    if (shouldUseLocalMirror.value) {
      await localFetchFoods()
      return
    }
    await onlineFetchFoods()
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
  const submitForm = async (data: CreateFoodData, imageFile?: File | null): Promise<void> => {
    if (shouldUseLocalMirror.value) {
      await localSubmitForm(data, imageFile)
      return
    }
    const created = await onlineSubmitForm(data)
    if (created && imageFile && canAttachFoodImage.value) {
      await attachImageToCreated(created, imageFile)
    }
  }

  const {
    basket,
    isBasketFull,
    addToBasket,
    removeFromBasket,
    updateBasketServing,
    clearBasket,
    basketTotalCalories,
  } = useDietBasket()
  const { dietSearchKeywords, ensureLoaded } = useUserPreferences()

  const isBasketExpanded = ref(true)
  const isSubmitting = ref(false)

  let resetListTimeout: ReturnType<typeof setTimeout> | undefined

  const { schedule, flush } = useDebouncedCallback(() => {
    void handleSearch()
  })

  watch(isManagerVisible, async (isOpen) => {
    if (isOpen) {
      clearTimeout(resetListTimeout)
      clearBasket()
      queryParams.keyword = ''
      queryParams.scope = 'smart'
      isBasketExpanded.value = true
      await ensureLoaded()
      await fetchFoods()
    } else {
      resetListTimeout = setTimeout(() => {
        if (shouldUseLocalMirror.value) {
          localAllRecords.value = []
        } else {
          onlineFoodList.value = []
        }
      }, 300)
    }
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

  const handleClearKeyword = (): void => {
    onKeywordInput('')
  }

  const handleKeywordChipSelect = (keyword: string): void => {
    if (queryParams.keyword === keyword) return
    queryParams.keyword = keyword
    triggerSearch(true)
  }

  const openAddDialog = (mealType: MealType): void => {
    activeMealType.value = mealType
    isManagerVisible.value = true
  }

  const closeDrawer = (): void => {
    isManagerVisible.value = false
  }

  const handleAddToBasket = (food: FoodItem): void => {
    addToBasket(food, recordDate.value)
    if (!isBasketExpanded.value) isBasketExpanded.value = true
  }

  const handleBatchSave = async (): Promise<void> => {
    if (basket.value.length === 0 || isSubmitting.value) return

    isSubmitting.value = true
    try {
      // 送出當下的快照：等待 API 期間使用者可能又加入或修改項目，成功後只能移除已送出的那些（M-005）
      const submitted = [...basket.value]
      const submitItems = submitted.map((item) => ({
        food_item_id: item.food_item_id,
        serving_count: item.serving_count,
        meal_type: activeMealType.value,
        record_at: item.record_at,
        client_uuid: item.client_uuid,
      }))

      const success = await createBatchLog({ items: submitItems })
      if (success) {
        await onSuccess()
        isManagerVisible.value = false
        const unchanged =
          basket.value.length === submitted.length &&
          submitted.every((item, index) => basket.value[index] === item)
        if (unchanged) {
          clearBasket()
        } else {
          for (let index = basket.value.length - 1; index >= 0; index -= 1) {
            if (submitted.includes(basket.value[index]!)) removeFromBasket(index)
          }
        }
      }
    } finally {
      isSubmitting.value = false
    }
  }

  const openCreateDialog = (): void => {
    openCreate()
  }

  const submitFoodForm = async (data: CreateFoodData, imageFile?: File | null): Promise<void> => {
    await submitForm(data, imageFile)
  }

  onBeforeUnmount(() => {
    clearTimeout(resetListTimeout)
  })

  return {
    isManagerVisible,
    activeMealType,
    openAddDialog,
    closeDrawer,
    foodList,
    queryParams,
    isLoading,
    totalItems,
    changePage,
    dietSearchKeywords,
    basket,
    isBasketFull,
    basketTotalCalories,
    isBasketExpanded,
    isSubmitting,
    showFormDialog,
    isFormSubmitting,
    onKeywordInput,
    handleClearKeyword,
    handleKeywordChipSelect,
    handleAddToBasket,
    removeFromBasket,
    updateBasketServing,
    handleBatchSave,
    openCreateDialog,
    canAttachFoodImage,
    submitFoodForm,
  }
}
