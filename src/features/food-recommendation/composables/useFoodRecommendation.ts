import type { ComputedRef, Ref } from 'vue'

import type { FoodOptionItem } from '@/features/food-library/types'

import { useOnlineStatus } from '@/core/device/useOnlineStatus'
import { AppError, isModuleUnavailable, isServerUnreachable } from '@/core/http/errors'
import { encodeTpeYmdAndTimeToApiIsoUtc, nowTpeHm } from '@/core/utils/date'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import type {
  BatchCreateDietLogData,
  DailyDietDashboard,
  MealType,
} from '@/features/diet-log/types'
import { useFoodReferenceData } from '@/features/food-library/composables/useFoodReferenceData'
import { applyPreferencesResponse } from '@/features/user/composables/preferenceEditorHelpers'
import { useUserPreferences } from '@/features/user/composables/useUserPreferences'
import { userAPI } from '@/features/user/api'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { foodRecommendationAPI } from '../api'
import {
  DEFAULT_RECOMMENDATION_REQUEST,
  DEFAULT_TEMPLATE_KEYS,
  MAX_FILTER_ITEMS,
  MAX_SELECTED_TEMPLATES,
  RATE_LIMIT_COOLDOWN_SECONDS,
  RANGE_NUTRIENTS,
  SLOW_SEARCH_HINT_MS,
  TEMPLATE_PRESETS,
} from '../constants'
import type {
  Allergen,
  FilterSelection,
  FoodRecommendationRequest,
  FoodRecommendationResult,
  RangeDefaults,
  RangeInputs,
  RangeMode,
  RangeNutrient,
  RangeTolerance,
  RecommendationFoodCard,
  RecommendationHistory,
  RemainingAmounts,
  ResolvedTemplatePreset,
  SelectionItem,
  SelectionSummary,
  VendorChannel,
  VendorChannelGroup,
} from '../types'
import {
  canGoNext as historyCanGoNext,
  canGoPrevious as historyCanGoPrevious,
  createHistory,
  currentEntry,
  goNext as historyGoNext,
  goPrevious as historyGoPrevious,
  pushHistory,
} from '../utils/history'
import { buildFilters, groupVendorsByChannel, toggleLimited } from '../utils/filters'
import {
  buildPreferencePatch,
  filterSelectionFromPreference,
  pruneFilterSelection,
  resolveRangeDefaults,
  toleranceFor,
} from '../utils/preferences'
import { buildNutrientRanges, computeRange } from '../utils/range'
import {
  addBundleToSelection,
  removeFromSelection,
  setSelectionQuantity,
  summarizeSelection,
  toggleInSelection,
  toServingCount,
} from '../utils/selection'
import { resolveTemplatePresets } from '../utils/templates'

export interface UseFoodRecommendationOptions {
  /** 飲食紀錄頁目前所選日期的 dashboard，剩餘量由它換算；沒有資料時欄位留空可手填 */
  dashboard: Readonly<Ref<DailyDietDashboard | null>>
  /** 確認記錄時寫入的餐別 */
  mealType: Readonly<Ref<MealType>>
  /** 確認記錄時寫入的日期（YYYY-MM-DD） */
  recordDate: Readonly<Ref<string>>
  createBatchLog: (data: BatchCreateDietLogData) => Promise<boolean>
  /** 記錄成功後呼叫（刷新飲食紀錄頁） */
  onSaved: () => void | Promise<void>
}

export interface UseFoodRecommendationReturn {
  /** 最近一次成功的搜尋結果；尚未搜尋或搜尋失敗時為 null */
  result: Ref<FoodRecommendationResult | null>
  /** 產生 result 的那次請求，畫面用它對應 template_index */
  request: Ref<FoodRecommendationRequest>
  isLoading: Ref<boolean>
  /** 搜尋超過 3 秒仍未回應，畫面補「搜尋條件較多，請稍候」 */
  isSlowSearch: Ref<boolean>
  /** 429 冷卻中：搜尋與換一批皆不送出 */
  isRateLimited: ComputedRef<boolean>
  /** 冷卻剩餘秒數，未冷卻為 0 */
  rateLimitRemaining: Ref<number>
  /** 503 MODULE_UNAVAILABLE：Admin 全域停用，畫面整頁改顯示停用說明 */
  isModuleDisabled: Ref<boolean>
  /** 瀏覽器離線或伺服器連不上：畫面顯示橫幅，搜尋停用；恢復後不自動搜尋 */
  isOffline: ComputedRef<boolean>
  /** 四個營養素目前的 Range Mode 與可編輯的 min／max */
  rangeInputs: Ref<RangeInputs>
  /** 下限大於上限等前端驗證錯誤；非空時 `search` 不會送出請求 */
  rangeErrors: ComputedRef<Partial<Record<RangeNutrient, string>>>
  /** 剩餘量 ≤ 0 的營養素，畫面顯示「今天已達標」 */
  depletedNutrients: ComputedRef<Record<RangeNutrient, boolean>>
  setRangeMode: (nutrient: RangeNutrient, mode: RangeMode) => void
  setRangeBound: (nutrient: RangeNutrient, bound: 'min' | 'max', value: number | null) => void
  /** 目前分類資料下可用的搭配方式（缺分類的選項已隱藏） */
  templatePresets: ComputedRef<ResolvedTemplatePreset[]>
  /** 已勾選且仍可用的搭配方式 key */
  selectedTemplateKeys: ComputedRef<string[]>
  /** 已勾滿上限，其餘未勾選項目應禁用 */
  isTemplateLimitReached: ComputedRef<boolean>
  toggleTemplate: (key: string, checked: boolean) => void
  /** 儲存為我的預設：只存 Range Mode、容許值與篩選清單，不存 min／max；需連線 */
  savePreference: () => Promise<void>
  isSavingPreference: Ref<boolean>
  /** 離線、儲存中或範圍有驗證錯誤時為 false，畫面據此停用「儲存為我的預設」 */
  canSavePreference: ComputedRef<boolean>
  /** 過敏原（排除）、Vendor（只包含）、Channel（只包含）、Category（排除）的勾選 */
  filterSelection: Ref<FilterSelection>
  allergenOptions: Ref<FoodOptionItem[]>
  channelOptions: Ref<FoodOptionItem[]>
  categoryOptions: ComputedRef<Array<{ id: number; name: string }>>
  vendorGroups: ComputedRef<VendorChannelGroup[]>
  /** Vendor、Channel、Category 各自是否已勾滿上限，其餘未勾選項目應禁用 */
  isVendorLimitReached: ComputedRef<boolean>
  isChannelLimitReached: ComputedRef<boolean>
  isCategoryLimitReached: ComputedRef<boolean>
  toggleAllergen: (value: Allergen, checked: boolean) => void
  toggleVendor: (id: number, checked: boolean) => void
  toggleChannel: (value: VendorChannel, checked: boolean) => void
  toggleExcludedCategory: (id: number, checked: boolean) => void
  search: () => Promise<void>
  /** 換一批：沿用目前批次的請求且不帶 seed，由後端產生新的；新批次推入歷史 */
  shuffle: () => Promise<void>
  /** 上一批／下一批只取記憶體快取，不重打 API */
  goPrevious: () => void
  goNext: () => void
  canShuffle: ComputedRef<boolean>
  canGoPrevious: ComputedRef<boolean>
  canGoNext: ComputedRef<boolean>
  /** 目前批次在歷史中的位置（從 1 起算）與總批數，無歷史時皆為 0 */
  historyPosition: ComputedRef<{ current: number; total: number }>
  /** Selection：存食物卡快照，換批不清空；超標只提示不阻擋 */
  selection: Ref<SelectionItem[]>
  selectionSummary: ComputedRef<SelectionSummary>
  toggleSelected: (card: RecommendationFoodCard) => void
  addBundleToSelection: (cards: readonly RecommendationFoodCard[]) => void
  removeSelected: (foodId: number) => void
  setQuantity: (foodId: number, quantity: number) => void
  /** 把 Selection 寫進飲食紀錄（份數＝包數 × 每包份數 total_servings）；成功回 true 並清空 Selection，回饋由 createBatchLog 負責 */
  commitSelection: () => Promise<boolean>
  isCommitting: Ref<boolean>
}

const EMPTY_REMAINING: RemainingAmounts = {
  calories: null,
  protein: null,
  fat: null,
  carbohydrates: null,
}

function createInitialInputs(defaults: RangeDefaults): RangeInputs {
  return {
    calories: { mode: defaults.calories.mode, min: null, max: null },
    protein: { mode: defaults.protein.mode, min: null, max: null },
    fat: { mode: defaults.fat.mode, min: null, max: null },
    carbohydrates: { mode: defaults.carbohydrates.mode, min: null, max: null },
  }
}

export function useFoodRecommendation(
  options: UseFoodRecommendationOptions,
): UseFoodRecommendationReturn {
  const result = ref<FoodRecommendationResult | null>(null)
  const request = ref<FoodRecommendationRequest>(DEFAULT_RECOMMENDATION_REQUEST)
  const isLoading = ref(false)
  const isSlowSearch = ref(false)
  let slowTimer: ReturnType<typeof setTimeout> | null = null
  const clearSlowTimer = (): void => {
    if (slowTimer) clearTimeout(slowTimer)
    slowTimer = null
    isSlowSearch.value = false
  }
  onUnmounted(clearSlowTimer)

  // 429 冷卻：每秒倒數，歸零即停止
  const rateLimitRemaining = ref(0)
  const isRateLimited = computed(() => rateLimitRemaining.value > 0)
  let cooldownTimer: ReturnType<typeof setInterval> | null = null
  const clearCooldownTimer = (): void => {
    if (cooldownTimer) clearInterval(cooldownTimer)
    cooldownTimer = null
  }
  const startCooldown = (): void => {
    clearCooldownTimer()
    rateLimitRemaining.value = RATE_LIMIT_COOLDOWN_SECONDS
    cooldownTimer = setInterval(() => {
      rateLimitRemaining.value -= 1
      if (rateLimitRemaining.value <= 0) clearCooldownTimer()
    }, 1000)
  }
  onUnmounted(clearCooldownTimer)

  const isModuleDisabled = ref(false)

  // 線上限定模組：離線判斷沿用全站訊號，不建 offline/、不寫 Dexie
  const { isOnline } = useOnlineStatus()
  const serverAvailabilityStore = useServerAvailabilityStore()
  const isOffline = computed(() => !isOnline.value || !serverAvailabilityStore.isServerAvailable)

  const remaining = computed<RemainingAmounts>(() => {
    const comparison = options.dashboard.value?.nutrition_target_comparison
    if (!comparison) return EMPTY_REMAINING
    return {
      calories: comparison.calories.remaining,
      protein: comparison.protein.remaining,
      fat: comparison.fat.remaining,
      carbohydrates: comparison.carbs.remaining,
    }
  })

  // 有儲存的「我的預設」時以它為準；沒有（或尚未載入）時是內建預設
  const userPreferences = useUserPreferences()
  const rangeDefaults = ref<RangeDefaults>(resolveRangeDefaults(null))
  const toleranceOf = (nutrient: RangeNutrient, mode: RangeMode): RangeTolerance =>
    toleranceFor(rangeDefaults.value, nutrient, mode)

  const rangeInputs = ref<RangeInputs>(createInitialInputs(rangeDefaults.value))
  // 使用者手改過 min／max 的營養素，剩餘量更新時不再覆蓋
  const editedNutrients = new Set<RangeNutrient>()

  const prefill = (nutrient: RangeNutrient): void => {
    const input = rangeInputs.value[nutrient]
    const { min, max } = computeRange(
      remaining.value[nutrient],
      input.mode,
      toleranceOf(nutrient, input.mode),
    )
    input.min = min
    input.max = max
  }

  watch(
    remaining,
    () => {
      for (const { key } of RANGE_NUTRIENTS) {
        if (!editedNutrients.has(key)) prefill(key)
      }
    },
    { immediate: true },
  )

  // 偏好載入期間使用者若已手動動過範圍／篩選，載入完成後不覆蓋他的改動
  let isFilterTouched = false

  const setRangeMode = (nutrient: RangeNutrient, mode: RangeMode): void => {
    isFilterTouched = true
    rangeInputs.value[nutrient].mode = mode
    editedNutrients.delete(nutrient)
    prefill(nutrient)
  }

  const setRangeBound = (
    nutrient: RangeNutrient,
    bound: 'min' | 'max',
    value: number | null,
  ): void => {
    isFilterTouched = true
    rangeInputs.value[nutrient][bound] = value
    editedNutrients.add(nutrient)
  }

  // 搭配方式：分類資料沿用食物參考資料；此頁為線上限定，不讀本機鏡像
  const reference = useFoodReferenceData(() => false)
  const templatePresets = computed(() =>
    resolveTemplatePresets(TEMPLATE_PRESETS, reference.categories.value),
  )
  const checkedTemplateKeys = ref<string[]>([...DEFAULT_TEMPLATE_KEYS])
  const selectedTemplateKeys = computed(() =>
    templatePresets.value
      .map((preset) => preset.key)
      .filter((key) => checkedTemplateKeys.value.includes(key)),
  )
  const isTemplateLimitReached = computed(
    () => selectedTemplateKeys.value.length >= MAX_SELECTED_TEMPLATES,
  )

  const toggleTemplate = (key: string, checked: boolean): void => {
    const others = checkedTemplateKeys.value.filter((k) => k !== key)
    if (!checked) {
      checkedTemplateKeys.value = others
      return
    }
    if (isTemplateLimitReached.value) return
    checkedTemplateKeys.value = [...others, key]
  }

  // 篩選：選項沿用食物參考資料。過敏原不設上限（後端上限即 Allergen 成員數）
  const filterSelection = ref<FilterSelection>({
    excludeAllergens: [],
    vendorIds: [],
    channels: [],
    excludeCategoryIds: [],
  })
  const vendorGroups = computed(() =>
    groupVendorsByChannel(reference.vendors.value, reference.channelOptions.value),
  )
  const categoryOptions = computed(() =>
    reference.categories.value.map(({ id, name }) => ({ id, name })),
  )
  const isVendorLimitReached = computed(
    () => filterSelection.value.vendorIds.length >= MAX_FILTER_ITEMS,
  )
  const isChannelLimitReached = computed(
    () => filterSelection.value.channels.length >= MAX_FILTER_ITEMS,
  )
  const isCategoryLimitReached = computed(
    () => filterSelection.value.excludeCategoryIds.length >= MAX_FILTER_ITEMS,
  )
  const toggleAllergen = (value: Allergen, checked: boolean): void => {
    isFilterTouched = true
    filterSelection.value.excludeAllergens = toggleLimited(
      filterSelection.value.excludeAllergens,
      value,
      checked,
      Number.MAX_SAFE_INTEGER,
    )
  }
  const toggleVendor = (id: number, checked: boolean): void => {
    isFilterTouched = true
    filterSelection.value.vendorIds = toggleLimited(
      filterSelection.value.vendorIds,
      id,
      checked,
      MAX_FILTER_ITEMS,
    )
  }
  const toggleChannel = (value: VendorChannel, checked: boolean): void => {
    isFilterTouched = true
    filterSelection.value.channels = toggleLimited(
      filterSelection.value.channels,
      value,
      checked,
      MAX_FILTER_ITEMS,
    )
  }
  const toggleExcludedCategory = (id: number, checked: boolean): void => {
    isFilterTouched = true
    filterSelection.value.excludeCategoryIds = toggleLimited(
      filterSelection.value.excludeCategoryIds,
      id,
      checked,
      MAX_FILTER_ITEMS,
    )
  }

  const applyStoredPreference = (): void => {
    const stored = userPreferences.foodRecommendation.value
    if (!stored) return
    rangeDefaults.value = resolveRangeDefaults(stored)
    for (const { key } of RANGE_NUTRIENTS) {
      rangeInputs.value[key].mode = rangeDefaults.value[key].mode
      editedNutrients.delete(key)
      prefill(key)
    }
    filterSelection.value = filterSelectionFromPreference(stored)
  }

  // 偏好讀取走既有偏好快取（離線可讀）；Vendor／Category 等參考資料到齊後，再移除預設裡已不存在的項目
  onMounted(async () => {
    const referenceLoading = reference.load()
    isFilterTouched = false
    await userPreferences.ensureLoaded()
    if (!isFilterTouched) applyStoredPreference()
    await referenceLoading
    filterSelection.value = pruneFilterSelection(filterSelection.value, {
      vendorIds: reference.vendors.value.map(({ id }) => id),
      categoryIds: reference.categories.value.map(({ id }) => id),
    })
  })

  const builtRanges = computed(() => buildNutrientRanges(rangeInputs.value))
  const rangeErrors = computed(() => builtRanges.value.errors)

  const selection = ref<SelectionItem[]>([])
  const selectionSummary = computed(() =>
    summarizeSelection(selection.value, builtRanges.value.ranges),
  )
  const toggleSelected = (card: RecommendationFoodCard): void => {
    selection.value = toggleInSelection(selection.value, card)
  }
  const addBundle = (cards: readonly RecommendationFoodCard[]): void => {
    selection.value = addBundleToSelection(selection.value, cards)
  }
  const removeSelected = (foodId: number): void => {
    selection.value = removeFromSelection(selection.value, foodId)
  }
  const setQuantity = (foodId: number, quantity: number): void => {
    selection.value = setSelectionQuantity(selection.value, foodId, quantity)
  }

  // 同一個食物的 client_uuid 在重試間沿用，後端才能冪等去重；成功後清掉
  const isCommitting = ref(false)
  const clientUuids = new Map<number, string>()
  const commitSelection = async (): Promise<boolean> => {
    if (isCommitting.value || selection.value.length === 0) return false
    isCommitting.value = true
    try {
      const recordAt = encodeTpeYmdAndTimeToApiIsoUtc(options.recordDate.value, nowTpeHm())
      const items = selection.value.map(({ card, quantity }) => {
        const clientUuid = clientUuids.get(card.food_id) ?? crypto.randomUUID()
        clientUuids.set(card.food_id, clientUuid)
        return {
          food_item_id: card.food_id,
          serving_count: toServingCount(card, quantity),
          meal_type: options.mealType.value,
          record_at: recordAt,
          client_uuid: clientUuid,
        }
      })
      const success = await options.createBatchLog({ items })
      if (!success) return false
      clientUuids.clear()
      selection.value = []
      await options.onSaved()
      return true
    } finally {
      isCommitting.value = false
    }
  }

  const depletedNutrients = computed(() => {
    const flags = { calories: false, protein: false, fat: false, carbohydrates: false }
    for (const { key } of RANGE_NUTRIENTS) {
      const value = remaining.value[key]
      flags[key] = rangeInputs.value[key].mode !== 'none' && value !== null && value <= 0
    }
    return flags
  })

  // 歷史堆疊只存記憶體；seed 由後端產生並隨 result 保存，前端不自己產生
  const history = ref<RecommendationHistory>(createHistory())
  const showCurrent = (): void => {
    const entry = currentEntry(history.value)
    if (!entry) return
    request.value = entry.request
    result.value = entry.result
  }
  const canGoPrevious = computed(() => historyCanGoPrevious(history.value))
  const canGoNext = computed(() => historyCanGoNext(history.value))
  const canShuffle = computed(() => currentEntry(history.value) !== null)
  const historyPosition = computed(() => ({
    current: history.value.index + 1,
    total: history.value.entries.length,
  }))
  const goPrevious = (): void => {
    history.value = historyGoPrevious(history.value)
    showCurrent()
  }
  const goNext = (): void => {
    history.value = historyGoNext(history.value)
    showCurrent()
  }

  // 使用者改動範圍、搭配方式或篩選後，舊歷史不再對應目前條件
  // conditionVersion 讓搜尋進行中改條件的舊回應被丟棄，避免用舊條件的結果／request 蓋掉新條件的歷史
  let conditionVersion = 0
  watch(
    [rangeInputs, checkedTemplateKeys, filterSelection],
    () => {
      conditionVersion += 1
      history.value = createHistory()
    },
    {
      deep: true,
      // sync：條件一變就立刻作廢在途請求；若等到 pre-flush，剛改完立刻按搜尋的請求會被誤判為舊條件
      flush: 'sync',
    },
  )

  const fetchBatch = async (body: FoodRecommendationRequest): Promise<void> => {
    if (isLoading.value || isRateLimited.value || isOffline.value) return
    isLoading.value = true
    slowTimer = setTimeout(() => (isSlowSearch.value = true), SLOW_SEARCH_HINT_MS)
    const versionAtRequest = conditionVersion
    try {
      const res = await foodRecommendationAPI.recommend(body)
      if (versionAtRequest !== conditionVersion) return
      if (!res.result || !res.data) {
        ElMessage.error(res.message || '搜尋搭配失敗')
        return
      }
      history.value = pushHistory(history.value, { request: body, result: res.data })
      showCurrent()
    } catch (error) {
      if (isModuleUnavailable(error)) {
        isModuleDisabled.value = true
      } else if (isServerUnreachable(error)) {
        serverAvailabilityStore.markServerUnavailable()
      } else if (error instanceof AppError && error.code === 'RATE_LIMIT_EXCEEDED') {
        startCooldown()
      } else {
        showComposableApiErrorToast(error, '搜尋搭配失敗')
      }
    } finally {
      clearSlowTimer()
      isLoading.value = false
    }
  }

  const isSavingPreference = ref(false)
  const canSavePreference = computed(
    () =>
      !isOffline.value &&
      !userPreferences.loadFailed.value &&
      !isSavingPreference.value &&
      Object.keys(rangeErrors.value).length === 0,
  )

  const savePreference = async (): Promise<void> => {
    if (!canSavePreference.value) return
    isSavingPreference.value = true
    try {
      const tolerances = {} as Record<RangeNutrient, RangeTolerance>
      for (const { key } of RANGE_NUTRIENTS) {
        tolerances[key] = toleranceOf(key, rangeInputs.value[key].mode)
      }
      const res = await userAPI.updateMe({
        preferences: {
          food_recommendation: buildPreferencePatch({
            inputs: rangeInputs.value,
            filters: filterSelection.value,
            remaining: remaining.value,
            edited: editedNutrients,
            tolerances,
          }),
        },
      })
      if (!res.result || !res.data) {
        ElMessage.error(res.message || '儲存預設失敗')
        return
      }
      await applyPreferencesResponse(res.data)
      rangeDefaults.value = resolveRangeDefaults(res.data.profile?.preferences?.food_recommendation)
      editedNutrients.clear()
      ElMessage.success('已儲存為你的預設')
    } catch (error) {
      showComposableApiErrorToast(error, '儲存預設失敗')
    } finally {
      isSavingPreference.value = false
    }
  }

  const search = async (): Promise<void> => {
    if (Object.keys(rangeErrors.value).length > 0) return
    if (selectedTemplateKeys.value.length === 0) return
    await fetchBatch({
      ...DEFAULT_RECOMMENDATION_REQUEST,
      nutrient_ranges: builtRanges.value.ranges,
      templates: templatePresets.value
        .filter((preset) => selectedTemplateKeys.value.includes(preset.key))
        .map((preset) => preset.template),
      filters: buildFilters(filterSelection.value),
    })
  }

  const shuffle = async (): Promise<void> => {
    const entry = currentEntry(history.value)
    if (entry) await fetchBatch(entry.request)
  }

  return {
    result,
    request,
    isLoading,
    isSlowSearch,
    isRateLimited,
    rateLimitRemaining,
    isModuleDisabled,
    isOffline,
    rangeInputs,
    rangeErrors,
    depletedNutrients,
    setRangeMode,
    setRangeBound,
    templatePresets,
    selectedTemplateKeys,
    isTemplateLimitReached,
    toggleTemplate,
    savePreference,
    isSavingPreference,
    canSavePreference,
    filterSelection,
    allergenOptions: reference.allergenOptions,
    channelOptions: reference.channelOptions,
    categoryOptions,
    vendorGroups,
    isVendorLimitReached,
    isChannelLimitReached,
    isCategoryLimitReached,
    toggleAllergen,
    toggleVendor,
    toggleChannel,
    toggleExcludedCategory,
    search,
    shuffle,
    goPrevious,
    goNext,
    canShuffle,
    canGoPrevious,
    canGoNext,
    historyPosition,
    selection,
    selectionSummary,
    toggleSelected,
    addBundleToSelection: addBundle,
    removeSelected,
    setQuantity,
    commitSelection,
    isCommitting,
  }
}
