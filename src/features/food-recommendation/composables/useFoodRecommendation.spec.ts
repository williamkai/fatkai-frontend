import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, reactive, ref, type Ref } from 'vue'
import { AppError } from '@/core/http/errors'
import type { ApiResponse } from '@/core/types'
import { createDietDashboard } from '@/features/diet-log/test/fixtures'
import type { DailyDietDashboard } from '@/features/diet-log/types'
import {
  DEFAULT_RECOMMENDATION_REQUEST,
  RATE_LIMIT_COOLDOWN_SECONDS,
  SLOW_SEARCH_HINT_MS,
} from '../constants'
import type { FoodRecommendationPreferences } from '@/features/user/types'
import type { FoodRecommendationResult } from '../types'
import { makeCard, makeResult } from '../test/fixtures'
import { useFoodRecommendation, type UseFoodRecommendationReturn } from './useFoodRecommendation'

enableAutoUnmount(afterEach)

const mocks = vi.hoisted(() => ({
  recommend: vi.fn(),
  updateMe: vi.fn(),
  applyPreferencesResponse: vi.fn(),
  ensureLoaded: vi.fn(),
  success: vi.fn(),
  storedPreference: { value: null as FoodRecommendationPreferences | null, loadFailed: false },
  toast: vi.fn(),
  error: vi.fn(),
  createBatchLog: vi.fn(),
  onSaved: vi.fn(),
  categories: [] as Array<{ id: number; code: string }>,
  vendors: [] as Array<{ id: number; name: string; channel: string; sort_order: number }>,
  channelOptions: [] as Array<{ value: string; label: string }>,
  load: vi.fn(),
  isOnline: { value: true },
  serverStore: { isServerAvailable: true, markServerUnavailable: vi.fn() },
}))

/** 只填 remaining，其餘欄位測試用不到 */
function makeDashboard(remaining: {
  calories: number
  protein: number
  fat: number
  carbs: number
}) {
  const detail = (value: number) => ({
    remaining: value,
    target: 0,
    consumed: 0,
    is_excess: value < 0,
  })
  return {
    nutrition_target_comparison: {
      calories: detail(remaining.calories),
      protein: detail(remaining.protein),
      fat: detail(remaining.fat),
      carbs: detail(remaining.carbs),
    },
  }
}

function makeOptions(dashboard?: ReturnType<typeof makeDashboard>) {
  return {
    dashboard: ref(dashboard ?? null) as never,
    mealType: ref('lunch' as const),
    recordDate: ref('2026-07-25'),
    createBatchLog: mocks.createBatchLog,
    onSaved: mocks.onSaved,
  }
}

vi.mock('../api', () => ({ foodRecommendationAPI: { recommend: mocks.recommend } }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error, success: mocks.success } }))
vi.mock('@/features/user/api', () => ({ userAPI: { updateMe: mocks.updateMe } }))
vi.mock('@/features/user/composables/preferenceEditorHelpers', () => ({
  applyPreferencesResponse: mocks.applyPreferencesResponse,
}))
vi.mock('@/features/user/composables/useUserPreferences', async () => {
  const { reactive: r, toRef } = await import('vue')
  mocks.storedPreference = r({
    value: null as FoodRecommendationPreferences | null,
    loadFailed: false,
  })
  return {
    useUserPreferences: () => ({
      ensureLoaded: mocks.ensureLoaded,
      loadFailed: toRef(mocks.storedPreference, 'loadFailed'),
      foodRecommendation: toRef(mocks.storedPreference, 'value'),
    }),
  }
})
vi.mock('@/features/food-library/composables/useFoodReferenceData', () => ({
  useFoodReferenceData: () => ({
    categories: ref(mocks.categories),
    vendors: ref(mocks.vendors),
    channelOptions: ref(mocks.channelOptions),
    allergenOptions: ref([]),
    load: mocks.load,
  }),
}))
vi.mock('@/core/device/useOnlineStatus', async () => {
  const { toRef } = await import('vue')
  mocks.isOnline = reactive({ value: true })
  return { useOnlineStatus: () => ({ isOnline: toRef(mocks.isOnline, 'value') }) }
})
vi.mock('@/stores/serverAvailability', async () => {
  const { reactive: r } = await import('vue')
  mocks.serverStore = r({
    isServerAvailable: true,
    markServerUnavailable: vi.fn(() => {
      mocks.serverStore.isServerAvailable = false
    }),
  })
  return { useServerAvailabilityStore: () => mocks.serverStore }
})
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: mocks.toast }))

describe('useFoodRecommendation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createBatchLog.mockResolvedValue(true)
    mocks.storedPreference.value = null
    mocks.storedPreference.loadFailed = false
    mocks.ensureLoaded.mockResolvedValue(undefined)
    mocks.load.mockResolvedValue(undefined)
    mocks.applyPreferencesResponse.mockResolvedValue(undefined)
    mocks.categories = []
    mocks.isOnline.value = true
    mocks.serverStore.isServerAvailable = true
  })

  it('search 以範圍區的輸入呼叫 API 並保存結果', async () => {
    const data = makeResult()
    mocks.recommend.mockResolvedValue({ result: true, data })
    const { result, isLoading, setRangeBound, search } = useFoodRecommendation(makeOptions())
    setRangeBound('calories', 'min', 500)
    setRangeBound('calories', 'max', 700)

    await search()

    expect(mocks.recommend).toHaveBeenCalledWith({
      ...DEFAULT_RECOMMENDATION_REQUEST,
      nutrient_ranges: { calories: { min: 500, max: 700 } },
      templates: [{ slots: [{}] }],
    })
    expect(result.value).toEqual(data)
    expect(isLoading.value).toBe(false)
  })

  it('後端回 result=false 時顯示訊息且不保存結果', async () => {
    mocks.recommend.mockResolvedValue({ result: false, message: '失敗了', data: null })
    const { result, search } = useFoodRecommendation(makeOptions())

    await search()

    expect(mocks.error).toHaveBeenCalledWith('失敗了')
    expect(result.value).toBeNull()
  })

  it('請求拋錯時交給 composable 錯誤回饋並結束載入', async () => {
    const error = new Error('boom')
    mocks.recommend.mockRejectedValue(error)
    const { isLoading, search } = useFoodRecommendation(makeOptions())

    await search()

    expect(mocks.toast).toHaveBeenCalledWith(error, '搜尋搭配失敗')
    expect(isLoading.value).toBe(false)
  })

  it('載入中重複呼叫不會並發送出', async () => {
    let resolve: (value: unknown) => void = () => {}
    mocks.recommend.mockReturnValue(new Promise((r) => (resolve = r)))
    const { search } = useFoodRecommendation(makeOptions())

    const first = search()
    await search()
    resolve({ result: true, data: makeResult() })
    await first

    expect(mocks.recommend).toHaveBeenCalledTimes(1)
  })

  it('搜尋進行中改了條件，舊條件的回應被丟棄而不寫入結果與歷史', async () => {
    let resolve: (value: unknown) => void = () => {}
    mocks.recommend.mockReturnValue(new Promise((r) => (resolve = r)))
    const { result, isLoading, setRangeBound, search } = useFoodRecommendation(makeOptions())

    const pending = search()
    setRangeBound('calories', 'min', 500)
    await nextTick()
    resolve({ result: true, data: makeResult() })
    await pending

    expect(result.value).toBeNull()
    expect(isLoading.value).toBe(false)
  })

  describe('範圍區', () => {
    function mountWithDietLog(remaining: Parameters<typeof makeDashboard>[0]) {
      return useFoodRecommendation(makeOptions(makeDashboard(remaining)))
    }

    it('沒有 dashboard 時欄位留空可手填', () => {
      const { rangeInputs } = useFoodRecommendation(makeOptions())

      expect(rangeInputs.value.calories).toEqual({ mode: 'target', min: null, max: null })
    })

    it('有剩餘量時依預設模式預填四個營養素', () => {
      const { rangeInputs } = mountWithDietLog({ calories: 500, protein: 40, fat: 20, carbs: 80 })

      expect(rangeInputs.value.calories).toEqual({ mode: 'target', min: 400, max: 600 })
      expect(rangeInputs.value.protein).toEqual({ mode: 'target', min: 35, max: 60 })
      expect(rangeInputs.value.fat).toEqual({ mode: 'cap', min: null, max: 20 })
      expect(rangeInputs.value.carbohydrates).toEqual({ mode: 'cap', min: null, max: 80 })
    })

    it('切換模式會重新預填，選「不限制」兩端皆省略', async () => {
      mocks.recommend.mockResolvedValue({ result: true, data: makeResult() })
      const { rangeInputs, setRangeMode, search } = mountWithDietLog({
        calories: 500,
        protein: 40,
        fat: 20,
        carbs: 80,
      })

      setRangeMode('calories', 'cap')
      expect(rangeInputs.value.calories).toEqual({ mode: 'cap', min: null, max: 500 })

      setRangeMode('calories', 'none')
      await search()
      const body = mocks.recommend.mock.calls[0]?.[0]
      expect(body.nutrient_ranges.calories).toBeUndefined()
    })

    it('選完模式後 min／max 仍可手改，並以手改的值送出', async () => {
      mocks.recommend.mockResolvedValue({ result: true, data: makeResult() })
      const { setRangeBound, search } = mountWithDietLog({
        calories: 500,
        protein: 40,
        fat: 20,
        carbs: 80,
      })

      setRangeBound('calories', 'min', 550)
      setRangeBound('calories', 'max', 650)
      await search()

      expect(mocks.recommend.mock.calls[0]?.[0].nutrient_ranges.calories).toEqual({
        min: 550,
        max: 650,
      })
    })

    it('剩餘量 ≤ 0 時 min 夾 0 並標記今天已達標', () => {
      const { rangeInputs, depletedNutrients } = mountWithDietLog({
        calories: -100,
        protein: 40,
        fat: 0,
        carbs: 80,
      })

      expect(rangeInputs.value.calories.min).toBe(0)
      expect(depletedNutrients.value).toEqual({
        calories: true,
        protein: false,
        fat: true,
        carbohydrates: false,
      })
    })

    it('下限大於上限時回報錯誤且不送出請求', async () => {
      const { rangeErrors, setRangeBound, search } = useFoodRecommendation(makeOptions())
      setRangeBound('protein', 'min', 50)
      setRangeBound('protein', 'max', 30)

      await search()

      expect(rangeErrors.value.protein).toBe('下限不可大於上限')
      expect(mocks.recommend).not.toHaveBeenCalled()
    })
  })

  describe('reactive dashboard 與同步條件版本', () => {
    function mountReactive(): {
      dashboard: Ref<DailyDietDashboard | null>
      rec: UseFoodRecommendationReturn
    } {
      const dashboard = ref<DailyDietDashboard | null>(createDietDashboard())
      let rec: UseFoodRecommendationReturn | null = null
      mount(
        defineComponent({
          setup() {
            rec = useFoodRecommendation({
              dashboard,
              mealType: ref('lunch' as const),
              recordDate: ref('2026-07-25'),
              createBatchLog: mocks.createBatchLog,
              onSaved: mocks.onSaved,
            })
            return () => null
          },
        }),
      )
      if (!rec) throw new Error('Recommendation composable was not created')
      return { dashboard, rec }
    }

    it('dashboard 巢狀剩餘量更新時只預填未手改項目；切換模式後恢復自動預填', async () => {
      const { dashboard, rec } = mountReactive()
      await flushPromises()
      rec.setRangeBound('calories', 'min', 555)
      const comparison = dashboard.value!.nutrition_target_comparison!
      comparison.calories.remaining = 900
      comparison.protein.remaining = 30
      comparison.fat.remaining = 0
      await nextTick()

      expect(rec.rangeInputs.value.calories).toEqual({ mode: 'target', min: 555, max: 1680 })
      expect(rec.rangeInputs.value.protein).toEqual({ mode: 'target', min: 25, max: 50 })
      expect(rec.rangeInputs.value.fat).toEqual({ mode: 'cap', min: null, max: 0 })
      expect(rec.depletedNutrients.value.fat).toBe(true)
      rec.setRangeMode('calories', 'cap')
      expect(rec.rangeInputs.value.calories).toEqual({ mode: 'cap', min: null, max: 900 })
      comparison.calories.remaining = 800
      await nextTick()
      expect(rec.rangeInputs.value.calories.max).toBe(800)

      dashboard.value = null
      await nextTick()
      expect(rec.rangeInputs.value.calories).toEqual({ mode: 'cap', min: null, max: null })
      expect(rec.depletedNutrients.value.fat).toBe(false)
    })

    it('直接改動巢狀篩選會同步清空歷史，立刻搜尋的新結果仍可保存', async () => {
      const { rec } = mountReactive()
      await flushPromises()
      mocks.recommend.mockResolvedValueOnce({ result: true, data: makeResult({ seed: 1 }) })
      await rec.search()
      expect(rec.canShuffle.value).toBe(true)
      rec.filterSelection.value.excludeAllergens.push('milk')
      expect(rec.canShuffle.value).toBe(false)
      expect(rec.historyPosition.value).toEqual({ current: 0, total: 0 })

      mocks.recommend.mockResolvedValueOnce({ result: true, data: makeResult({ seed: 2 }) })
      await rec.search()
      expect(mocks.recommend.mock.lastCall?.[0].filters).toEqual({ exclude_allergens: ['milk'] })
      expect(rec.result.value?.seed).toBe(2)
      expect(rec.historyPosition.value).toEqual({ current: 1, total: 1 })
    })

    it('請求期間直接更改範圍的巢狀值，丟棄舊回應但仍允許用新條件重試', async () => {
      const { rec } = mountReactive()
      await flushPromises()
      let resolve: (response: ApiResponse<FoodRecommendationResult>) => void = () => undefined
      mocks.recommend.mockReturnValueOnce(
        new Promise<ApiResponse<FoodRecommendationResult>>((done) => {
          resolve = done
        }),
      )
      const pending = rec.search()
      rec.rangeInputs.value.calories.min = 100
      resolve({ result: true, data: makeResult({ seed: 1 }) })
      await pending
      expect(rec.result.value).toBeNull()
      expect(rec.isLoading.value).toBe(false)
      expect(rec.historyPosition.value).toEqual({ current: 0, total: 0 })

      mocks.recommend.mockResolvedValueOnce({ result: true, data: makeResult({ seed: 2 }) })
      await rec.search()
      expect(mocks.recommend.mock.lastCall?.[0].nutrient_ranges.calories).toEqual({
        min: 100,
        max: 1680,
      })
      expect(rec.result.value?.seed).toBe(2)
    })
  })

  describe('搭配方式', () => {
    const fullCategories = [
      'main_meal',
      'rice_roll',
      'bread_sandwich',
      'hot_food',
      'side_dish',
      'egg',
      'fresh_salad',
      'beverage',
      'dairy',
    ].map((code, index) => ({ id: index + 1, code }))

    it('分類載入後預設勾「只買 1 樣」與「主食＋飲料」，搜尋帶出對應 Template', async () => {
      mocks.categories = fullCategories
      mocks.recommend.mockResolvedValue({ result: true, data: makeResult() })
      const { selectedTemplateKeys, search } = useFoodRecommendation(makeOptions())

      expect(selectedTemplateKeys.value).toEqual(['single', 'staple_beverage'])
      await search()

      expect(mocks.recommend.mock.calls[0]?.[0].templates).toEqual([
        { slots: [{}] },
        { slots: [{ category_ids: [1, 2, 3, 4] }, { category_ids: [8, 9] }] },
      ])
    })

    it('勾滿 3 個後 isTemplateLimitReached 為 true，且不再接受新增', () => {
      mocks.categories = fullCategories
      const { selectedTemplateKeys, isTemplateLimitReached, toggleTemplate } =
        useFoodRecommendation(makeOptions())

      toggleTemplate('staple_side_beverage', true)
      expect(selectedTemplateKeys.value).toHaveLength(3)
      expect(isTemplateLimitReached.value).toBe(true)

      toggleTemplate('single', true)
      expect(selectedTemplateKeys.value).toEqual([
        'single',
        'staple_beverage',
        'staple_side_beverage',
      ])

      toggleTemplate('single', false)
      expect(isTemplateLimitReached.value).toBe(false)
      expect(selectedTemplateKeys.value).toEqual(['staple_beverage', 'staple_side_beverage'])
    })

    it('預設選項缺分類而隱藏時，不計入勾選也不送出', async () => {
      mocks.categories = [{ id: 1, code: 'main_meal' }]
      mocks.recommend.mockResolvedValue({ result: true, data: makeResult() })
      const { templatePresets, selectedTemplateKeys, search } = useFoodRecommendation(makeOptions())

      expect(templatePresets.value.map((preset) => preset.key)).toEqual(['single'])
      expect(selectedTemplateKeys.value).toEqual(['single'])
      await search()

      expect(mocks.recommend.mock.calls[0]?.[0].templates).toEqual([{ slots: [{}] }])
    })

    it('一個都沒勾時不送出請求', async () => {
      const { toggleTemplate, search } = useFoodRecommendation(makeOptions())
      toggleTemplate('single', false)

      await search()

      expect(mocks.recommend).not.toHaveBeenCalled()
    })
  })

  describe('篩選區', () => {
    beforeEach(() => {
      mocks.recommend.mockResolvedValue({ result: true, data: makeResult() })
    })

    it('沒勾任何篩選時請求不帶 filters', async () => {
      const { search } = useFoodRecommendation(makeOptions())
      await search()
      expect(mocks.recommend.mock.calls[0]?.[0].filters).toBeUndefined()
    })

    it('四組篩選對應到後端欄位：過敏原與 Category 排除、Vendor 與 Channel 只包含', async () => {
      const rec = useFoodRecommendation(makeOptions())
      rec.toggleAllergen('milk', true)
      rec.toggleVendor(3, true)
      rec.toggleChannel('supermarket', true)
      rec.toggleExcludedCategory(9, true)

      await rec.search()

      expect(mocks.recommend.mock.calls[0]?.[0].filters).toEqual({
        exclude_allergens: ['milk'],
        vendor_ids: [3],
        channels: ['supermarket'],
        exclude_category_ids: [9],
      })
    })

    it('Vendor、Channel、Category 各自上限 10，選滿後不再新增；過敏原不受限', () => {
      const rec = useFoodRecommendation(makeOptions())
      for (let i = 1; i <= 12; i++) {
        rec.toggleVendor(i, true)
        rec.toggleExcludedCategory(i, true)
      }
      const channels = ['convenience_store', 'supermarket', 'restaurant', 'street_food'] as const
      channels.forEach((c) => rec.toggleChannel(c, true))
      const allergens = [
        'milk',
        'egg',
        'gluten',
        'soy',
        'sesame',
        'nut_seed',
        'peanut',
        'fish',
      ] as const
      allergens.forEach((a) => rec.toggleAllergen(a, true))

      expect(rec.filterSelection.value.vendorIds).toHaveLength(10)
      expect(rec.isVendorLimitReached.value).toBe(true)
      expect(rec.filterSelection.value.excludeCategoryIds).toHaveLength(10)
      expect(rec.isCategoryLimitReached.value).toBe(true)
      expect(rec.isChannelLimitReached.value).toBe(false)
      expect(rec.filterSelection.value.excludeAllergens).toHaveLength(8)

      rec.toggleVendor(1, false)
      expect(rec.isVendorLimitReached.value).toBe(false)
    })

    it('Vendor 依 Channel 分組', () => {
      mocks.channelOptions = [{ value: 'convenience_store', label: '便利商店' }]
      mocks.vendors = [{ id: 1, name: '全家', channel: 'convenience_store', sort_order: 1 }]
      const { vendorGroups } = useFoodRecommendation(makeOptions())
      expect(vendorGroups.value).toEqual([
        { channel: 'convenience_store', label: '便利商店', vendors: [{ id: 1, name: '全家' }] },
      ])
      mocks.vendors = []
      mocks.channelOptions = []
    })
  })
  describe('確認記錄', () => {
    it('把 Selection 以「包數 × 每包份數」換算成份數，寫進指定餐別與日期，成功後清空並通知刷新', async () => {
      const { selection, addBundleToSelection, setQuantity, commitSelection } =
        useFoodRecommendation(makeOptions())
      addBundleToSelection([makeCard(1), makeCard(2)])
      setQuantity(2, 1.5)

      const ok = await commitSelection()

      expect(ok).toBe(true)
      const sent = mocks.createBatchLog.mock.calls[0]?.[0].items
      expect(sent).toHaveLength(2)
      // makeCard 的每包份數為 2：1 包記 2 份、1.5 包記 3 份
      expect(sent[0]).toMatchObject({ food_item_id: 1, serving_count: 2, meal_type: 'lunch' })
      expect(sent[1]).toMatchObject({ food_item_id: 2, serving_count: 3, meal_type: 'lunch' })
      expect(selection.value).toEqual([])
      expect(mocks.onSaved).toHaveBeenCalled()
    })

    it('失敗時保留 Selection，重試沿用同一組 client_uuid', async () => {
      mocks.createBatchLog.mockResolvedValueOnce(false)
      const { selection, toggleSelected, commitSelection } = useFoodRecommendation(makeOptions())
      toggleSelected(makeCard(1))

      expect(await commitSelection()).toBe(false)
      expect(selection.value).toHaveLength(1)
      expect(mocks.onSaved).not.toHaveBeenCalled()

      await commitSelection()
      const [first, second] = mocks.createBatchLog.mock.calls.map((c) => c[0].items[0].client_uuid)
      expect(first).toBe(second)
    })

    it('Selection 為空時不送出', async () => {
      const { commitSelection } = useFoodRecommendation(makeOptions())

      expect(await commitSelection()).toBe(false)
      expect(mocks.createBatchLog).not.toHaveBeenCalled()
    })
  })

  describe('Selection', () => {
    it('加入、移除、改數量，摘要隨範圍即時更新，超標不阻擋', () => {
      const {
        selection,
        selectionSummary,
        toggleSelected,
        setQuantity,
        setRangeBound,
        removeSelected,
      } = useFoodRecommendation(makeOptions())
      const a = makeCard(1)
      const b = makeCard(2)
      setRangeBound('calories', 'max', 400)

      toggleSelected(a)
      toggleSelected(b)
      expect(selectionSummary.value.totals.calories).toBe(600)
      expect(selectionSummary.value.nutrients.calories.gapText).toBe('超出 200kcal')

      setQuantity(1, 0.5)
      expect(selectionSummary.value.totals.calories).toBe(450)

      toggleSelected(a)
      removeSelected(2)
      expect(selection.value).toEqual([])
    })

    it('Bundle 整組加入；換批（重新搜尋）不清空 Selection', async () => {
      mocks.recommend.mockResolvedValue({ result: true, data: makeResult() })
      const { selection, addBundleToSelection, search } = useFoodRecommendation(makeOptions())
      addBundleToSelection([makeCard(1), makeCard(2)])

      await search()

      expect(selection.value.map((entry) => entry.card.food_id)).toEqual([1, 2])
    })
  })
  describe('換一批與歷史堆疊', () => {
    const respond = (...seeds: number[]): void => {
      for (const seed of seeds) {
        mocks.recommend.mockResolvedValueOnce({ result: true, data: makeResult({ seed }) })
      }
    }

    it('換一批送出不含 seed 的相同條件，新回應推入歷史', async () => {
      respond(1, 2)
      const rec = useFoodRecommendation(makeOptions())
      await rec.search()
      await rec.shuffle()

      expect(mocks.recommend).toHaveBeenCalledTimes(2)
      const [firstBody, secondBody] = mocks.recommend.mock.calls.map(([body]) => body)
      expect(secondBody).toEqual(firstBody)
      expect(secondBody).not.toHaveProperty('seed')
      expect(rec.result.value?.seed).toBe(2)
      expect(rec.canGoPrevious.value).toBe(true)
    })

    it('上一批、下一批取快取，不發任何請求', async () => {
      respond(1, 2)
      const rec = useFoodRecommendation(makeOptions())
      await rec.search()
      await rec.shuffle()

      rec.goPrevious()
      expect(rec.result.value?.seed).toBe(1)
      rec.goNext()
      expect(rec.result.value?.seed).toBe(2)
      expect(mocks.recommend).toHaveBeenCalledTimes(2)
    })

    it('在中間換一批會截斷其後的項目', async () => {
      respond(1, 2, 3)
      const rec = useFoodRecommendation(makeOptions())
      await rec.search()
      await rec.shuffle()
      rec.goPrevious()
      await rec.shuffle()

      expect(rec.result.value?.seed).toBe(3)
      expect(rec.canGoNext.value).toBe(false)
      rec.goPrevious()
      expect(rec.result.value?.seed).toBe(1)
    })

    it('改動範圍、搭配方式或篩選時清空歷史', async () => {
      const changes: Array<(rec: ReturnType<typeof useFoodRecommendation>) => void> = [
        (rec) => rec.setRangeBound('calories', 'max', 900),
        (rec) => rec.setRangeMode('fat', 'none'),
        (rec) => rec.toggleTemplate('single', false),
        (rec) => rec.toggleVendor(1, true),
      ]
      for (const change of changes) {
        respond(1, 2)
        const rec = useFoodRecommendation(makeOptions())
        await rec.search()
        await rec.shuffle()
        expect(rec.canGoPrevious.value).toBe(true)

        change(rec)
        await nextTick()

        expect(rec.canGoPrevious.value).toBe(false)
        expect(rec.canShuffle.value).toBe(false)
      }
    })

    it('換批不清空 Selection', async () => {
      respond(1, 2)
      const rec = useFoodRecommendation(makeOptions())
      rec.toggleSelected(makeCard(1))
      await rec.search()
      await rec.shuffle()
      rec.goPrevious()

      expect(rec.selection.value.map((entry) => entry.card.food_id)).toEqual([1])
    })

    it('換一批失敗時維持目前批次與歷史', async () => {
      respond(1)
      const rec = useFoodRecommendation(makeOptions())
      await rec.search()
      mocks.recommend.mockRejectedValueOnce(new Error('boom'))
      await rec.shuffle()

      expect(rec.result.value?.seed).toBe(1)
      expect(rec.canGoPrevious.value).toBe(false)
    })
  })

  describe('載入與結果狀態', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('搜尋超過 3 秒才標記 isSlowSearch，結束後復原', async () => {
      vi.useFakeTimers()
      let resolve: (value: unknown) => void = () => {}
      mocks.recommend.mockReturnValue(new Promise((r) => (resolve = r)))
      const { isSlowSearch, search } = useFoodRecommendation(makeOptions())

      const pending = search()
      await vi.advanceTimersByTimeAsync(SLOW_SEARCH_HINT_MS - 1)
      expect(isSlowSearch.value).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      expect(isSlowSearch.value).toBe(true)

      resolve({ result: true, data: makeResult() })
      await pending
      expect(isSlowSearch.value).toBe(false)
    })

    it('3 秒內完成時不會留下計時器', async () => {
      vi.useFakeTimers()
      mocks.recommend.mockResolvedValue({ result: true, data: makeResult() })
      const { isSlowSearch, search } = useFoodRecommendation(makeOptions())

      await search()

      expect(vi.getTimerCount()).toBe(0)
      expect(isSlowSearch.value).toBe(false)
    })

    it('請求失敗時也清除計時器', async () => {
      vi.useFakeTimers()
      mocks.recommend.mockRejectedValue(new Error('boom'))
      const { isSlowSearch, search } = useFoodRecommendation(makeOptions())

      await search()

      expect(vi.getTimerCount()).toBe(0)
      expect(isSlowSearch.value).toBe(false)
    })

    it('換一批同樣不會並發，且同樣顯示慢速提示', async () => {
      vi.useFakeTimers()
      mocks.recommend.mockResolvedValueOnce({ result: true, data: makeResult() })
      const rec = useFoodRecommendation(makeOptions())
      await rec.search()
      let resolve: (value: unknown) => void = () => {}
      mocks.recommend.mockReturnValue(new Promise((r) => (resolve = r)))

      const pending = rec.shuffle()
      await rec.shuffle()
      await vi.advanceTimersByTimeAsync(SLOW_SEARCH_HINT_MS)
      expect(rec.isSlowSearch.value).toBe(true)
      resolve({ result: true, data: makeResult() })
      await pending

      expect(mocks.recommend).toHaveBeenCalledTimes(2)
    })

    it('搜尋失敗時維持目前批次與歷史', async () => {
      mocks.recommend.mockResolvedValueOnce({ result: true, data: makeResult() })
      const rec = useFoodRecommendation(makeOptions())
      await rec.search()
      const before = rec.result.value
      mocks.recommend.mockResolvedValueOnce({ result: false, message: '失敗', data: null })
      await rec.search()

      expect(rec.result.value).toStrictEqual(before)
      expect(rec.historyPosition.value).toEqual({ current: 1, total: 1 })
    })

    it('200 但 bundles 為空時仍保存結果與 Pool，warnings 原樣保留', async () => {
      const base = makeResult()
      const data = { ...base, bundles: [], warnings: ['搜尋已截斷'] }
      mocks.recommend.mockResolvedValue({ result: true, data })
      const { result, search } = useFoodRecommendation(makeOptions())

      await search()

      expect(result.value?.bundles).toEqual([])
      expect(result.value?.pools).toEqual(base.pools)
      expect(result.value?.warnings).toEqual(['搜尋已截斷'])
    })

    it('卸載時清除進行中的計時器', async () => {
      vi.useFakeTimers()
      mocks.recommend.mockReturnValue(new Promise(() => {}))
      let search: () => Promise<void> = async () => {}
      const wrapper = mount(
        defineComponent({
          setup() {
            search = useFoodRecommendation(makeOptions()).search
            return () => null
          },
        }),
      )

      void search()
      expect(vi.getTimerCount()).toBe(1)
      wrapper.unmount()

      expect(vi.getTimerCount()).toBe(0)
    })
  })

  describe('限流、停用與離線', () => {
    const appError = (status: number, code: string) =>
      new AppError({ message: 'x', code, status, handled: true })

    afterEach(() => vi.useRealTimers())

    it('429 後進入冷卻，搜尋與換一批皆被擋下，倒數結束恢復', async () => {
      vi.useFakeTimers()
      mocks.recommend.mockResolvedValueOnce({ result: true, data: makeResult() })
      const rec = useFoodRecommendation(makeOptions())
      await rec.search()
      mocks.recommend.mockRejectedValueOnce(appError(429, 'RATE_LIMIT_EXCEEDED'))
      await rec.shuffle()

      expect(rec.isRateLimited.value).toBe(true)
      expect(rec.rateLimitRemaining.value).toBe(RATE_LIMIT_COOLDOWN_SECONDS)
      expect(mocks.toast).not.toHaveBeenCalled()

      mocks.recommend.mockClear()
      await rec.search()
      await rec.shuffle()
      expect(mocks.recommend).not.toHaveBeenCalled()

      vi.advanceTimersByTime((RATE_LIMIT_COOLDOWN_SECONDS - 1) * 1000)
      expect(rec.rateLimitRemaining.value).toBe(1)
      expect(rec.isRateLimited.value).toBe(true)
      vi.advanceTimersByTime(1000)
      expect(rec.isRateLimited.value).toBe(false)
      expect(vi.getTimerCount()).toBe(0)

      mocks.recommend.mockResolvedValueOnce({ result: true, data: makeResult() })
      await rec.search()
      expect(mocks.recommend).toHaveBeenCalledTimes(1)
    })

    it('503 MODULE_UNAVAILABLE 標記功能停用，不視為離線', async () => {
      mocks.recommend.mockRejectedValue(appError(503, 'MODULE_UNAVAILABLE'))
      const rec = useFoodRecommendation(makeOptions())

      await rec.search()

      expect(rec.isModuleDisabled.value).toBe(true)
      expect(rec.isOffline.value).toBe(false)
      expect(mocks.serverStore.markServerUnavailable).not.toHaveBeenCalled()
    })

    it('422 走既有錯誤提示，不進冷卻也不停用', async () => {
      const error = appError(422, 'VALIDATION_ERROR')
      mocks.recommend.mockRejectedValue(error)
      const rec = useFoodRecommendation(makeOptions())

      await rec.search()

      expect(mocks.toast).toHaveBeenCalledWith(error, '搜尋搭配失敗')
      expect(rec.isRateLimited.value).toBe(false)
      expect(rec.isModuleDisabled.value).toBe(false)
    })

    it('瀏覽器離線時 isOffline 為 true，search 與 shuffle 不發請求，範圍仍可調整', async () => {
      mocks.isOnline.value = false
      const rec = useFoodRecommendation(makeOptions())

      await rec.search()
      await rec.shuffle()
      rec.setRangeBound('calories', 'min', 123)

      expect(rec.isOffline.value).toBe(true)
      expect(mocks.recommend).not.toHaveBeenCalled()
      expect(rec.rangeInputs.value.calories.min).toBe(123)
    })

    it('伺服器連不上（502／504／status 0）標記伺服器不可用並視同離線', async () => {
      mocks.recommend.mockRejectedValue(appError(0, 'UNKNOWN'))
      const rec = useFoodRecommendation(makeOptions())

      await rec.search()

      expect(mocks.serverStore.markServerUnavailable).toHaveBeenCalled()
      expect(rec.isOffline.value).toBe(true)
      mocks.recommend.mockClear()
      await rec.search()
      expect(mocks.recommend).not.toHaveBeenCalled()
    })

    it('恢復連線後 isOffline 變 false，且不自動搜尋', async () => {
      mocks.isOnline.value = false
      const rec = useFoodRecommendation(makeOptions())
      await nextTick()

      mocks.isOnline.value = true
      await nextTick()

      expect(rec.isOffline.value).toBe(false)
      expect(mocks.recommend).not.toHaveBeenCalled()
    })

    it('卸載時清除冷卻計時器', async () => {
      vi.useFakeTimers()
      mocks.recommend.mockRejectedValue(appError(429, 'RATE_LIMIT_EXCEEDED'))
      let search: () => Promise<void> = async () => {}
      const wrapper = mount(
        defineComponent({
          setup() {
            search = useFoodRecommendation(makeOptions()).search
            return () => null
          },
        }),
      )

      await search()
      expect(vi.getTimerCount()).toBe(1)
      wrapper.unmount()

      expect(vi.getTimerCount()).toBe(0)
    })
  })
  describe('Recommendation Preference', () => {
    const stored: FoodRecommendationPreferences = {
      calories: { mode: 'target', lower_tolerance_pct: 10, upper_tolerance_pct: 30 },
      protein: { mode: 'unlimited', lower_tolerance_g: null, upper_tolerance_g: null },
      fat: { mode: 'target', lower_tolerance_g: 3, upper_tolerance_g: 7 },
      carbohydrates: null,
      exclude_allergens: ['milk'],
      exclude_category_ids: [3, 98],
      vendor_ids: [1, 99],
      channels: ['convenience_store'],
    }

    function mountComposable(dashboard?: ReturnType<typeof makeDashboard>): {
      api: ReturnType<typeof useFoodRecommendation>
      flush: () => Promise<void>
    } {
      let api!: ReturnType<typeof useFoodRecommendation>
      mount(
        defineComponent({
          setup() {
            api = useFoodRecommendation(makeOptions(dashboard))
            return () => null
          },
        }),
      )
      return {
        api,
        flush: async () => {
          await flushPromises()
        },
      }
    }

    it('進頁面以儲存的預設預填模式、容許值與篩選，並移除已不存在的 Vendor／Category', async () => {
      mocks.storedPreference.value = stored
      mocks.categories = [{ id: 3, code: 'a' }]
      mocks.vendors = [{ id: 1, name: 'A', channel: 'convenience_store', sort_order: 1 }]
      const { api, flush } = mountComposable(
        makeDashboard({ calories: 1000, protein: 40, fat: 50, carbs: 100 }),
      )
      await flush()

      expect(mocks.ensureLoaded).toHaveBeenCalled()
      // 熱量 −10%／+30%；脂肪 −3g／+7g；蛋白質不限制；碳水無偏好沿用內建「不超過」
      expect(api.rangeInputs.value.calories).toEqual({ mode: 'target', min: 900, max: 1300 })
      expect(api.rangeInputs.value.fat).toEqual({ mode: 'target', min: 47, max: 57 })
      expect(api.rangeInputs.value.protein).toEqual({ mode: 'none', min: null, max: null })
      expect(api.rangeInputs.value.carbohydrates).toEqual({ mode: 'cap', min: null, max: 100 })
      expect(api.filterSelection.value).toEqual({
        excludeAllergens: ['milk'],
        excludeCategoryIds: [3],
        vendorIds: [1],
        channels: ['convenience_store'],
      })
    })

    it('沒有儲存的預設時沿用內建預設', async () => {
      const { api, flush } = mountComposable()
      await flush()

      expect(api.rangeInputs.value.calories.mode).toBe('target')
      expect(api.rangeInputs.value.fat.mode).toBe('cap')
      expect(api.filterSelection.value.excludeAllergens).toEqual([])
    })

    it('儲存只送模式、容許值與篩選清單（不含 min／max），成功後有回饋並以回應為新預設', async () => {
      const response = { profile: { preferences: { food_recommendation: stored } } }
      mocks.updateMe.mockResolvedValue({ result: true, data: response })
      const { api, flush } = mountComposable()
      await flush()
      api.setRangeMode('protein', 'none')
      api.toggleAllergen('egg', true)

      await api.savePreference()

      const sent = mocks.updateMe.mock.calls[0]?.[0].preferences.food_recommendation
      expect(sent?.protein).toEqual({ mode: 'unlimited' })
      expect(sent?.exclude_allergens).toEqual(['egg'])
      expect(sent?.calories).toEqual({
        mode: 'target',
        lower_tolerance_pct: 20,
        upper_tolerance_pct: 20,
      })
      expect(JSON.stringify(sent)).not.toMatch(/"(min|max)"/)
      expect(mocks.applyPreferencesResponse).toHaveBeenCalledWith(response)
      expect(mocks.success).toHaveBeenCalled()
      expect(api.isSavingPreference.value).toBe(false)
      expect(api.rangeInputs.value.protein.mode).toBe('none')
    })

    it('偏好載入完成前使用者已改過篩選／範圍：載入結果不覆蓋他的改動', async () => {
      mocks.storedPreference.value = stored
      let release: () => void = () => {}
      mocks.ensureLoaded.mockImplementation(() => new Promise<void>((r) => (release = r)))
      const { api, flush } = mountComposable()
      await flush()

      api.toggleAllergen('egg', true)
      release()
      await flush()

      expect(api.filterSelection.value.excludeAllergens).toEqual(['egg'])
      expect(api.rangeInputs.value.calories.mode).not.toBe('unlimited')
    })

    it('偏好載入失敗時停用儲存，避免以空偏好覆蓋既有設定', async () => {
      mocks.storedPreference.loadFailed = true
      const { api, flush } = mountComposable()
      await flush()

      expect(api.canSavePreference.value).toBe(false)
      await api.savePreference()
      expect(mocks.updateMe).not.toHaveBeenCalled()
    })

    it('臨時調整（改範圍、篩選）不會呼叫儲存', async () => {
      const { api, flush } = mountComposable()
      await flush()

      api.setRangeBound('calories', 'min', 500)
      api.setRangeMode('fat', 'none')
      api.toggleVendor(1, true)

      expect(mocks.updateMe).not.toHaveBeenCalled()
    })

    it('儲存失敗時顯示錯誤、不顯示成功並結束儲存中', async () => {
      mocks.updateMe.mockRejectedValue(new Error('boom'))
      const { api, flush } = mountComposable()
      await flush()

      await api.savePreference()

      expect(mocks.toast).toHaveBeenCalledWith(expect.any(Error), '儲存預設失敗')
      expect(mocks.success).not.toHaveBeenCalled()
      expect(api.isSavingPreference.value).toBe(false)
    })

    it('後端回 result=false 時顯示後端訊息', async () => {
      mocks.updateMe.mockResolvedValue({ result: false, message: '不行', data: null })
      const { api } = mountComposable()

      await api.savePreference()

      expect(mocks.error).toHaveBeenCalledWith('不行')
      expect(mocks.success).not.toHaveBeenCalled()
    })

    it('離線時不能儲存（按鈕停用、不送請求），但仍以快取的預設預填', async () => {
      mocks.storedPreference.value = stored
      mocks.isOnline.value = false
      const { api, flush } = mountComposable()
      await flush()

      expect(api.canSavePreference.value).toBe(false)
      await api.savePreference()

      expect(mocks.updateMe).not.toHaveBeenCalled()
      expect(api.rangeInputs.value.protein.mode).toBe('none')
    })

    it('範圍有驗證錯誤時不能儲存', async () => {
      const { api, flush } = mountComposable()
      await flush()
      api.setRangeBound('calories', 'min', 900)
      api.setRangeBound('calories', 'max', 100)

      expect(api.canSavePreference.value).toBe(false)
    })
  })
})
