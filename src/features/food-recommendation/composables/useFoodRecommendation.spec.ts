import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, reactive, ref } from 'vue'
import { AppError } from '@/core/http/errors'
import {
  DEFAULT_RECOMMENDATION_REQUEST,
  RATE_LIMIT_COOLDOWN_SECONDS,
  SLOW_SEARCH_HINT_MS,
} from '../constants'
import { makeCard, makeResult } from '../test/fixtures'
import { useFoodRecommendation } from './useFoodRecommendation'

const mocks = vi.hoisted(() => ({
  recommend: vi.fn(),
  toast: vi.fn(),
  error: vi.fn(),
  hasModule: vi.fn(),
  useDietLog: vi.fn(),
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

vi.mock('../api', () => ({ foodRecommendationAPI: { recommend: mocks.recommend } }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ hasModule: mocks.hasModule }) }))
vi.mock('@/features/diet-log/composables/useDietLog', () => ({ useDietLog: mocks.useDietLog }))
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
    mocks.hasModule.mockReturnValue(false)
    mocks.categories = []
    mocks.isOnline.value = true
    mocks.serverStore.isServerAvailable = true
  })

  it('search 以範圍區的輸入呼叫 API 並保存結果', async () => {
    const data = makeResult()
    mocks.recommend.mockResolvedValue({ result: true, data })
    const { result, isLoading, setRangeBound, search } = useFoodRecommendation()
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
    const { result, search } = useFoodRecommendation()

    await search()

    expect(mocks.error).toHaveBeenCalledWith('失敗了')
    expect(result.value).toBeNull()
  })

  it('請求拋錯時交給 composable 錯誤回饋並結束載入', async () => {
    const error = new Error('boom')
    mocks.recommend.mockRejectedValue(error)
    const { isLoading, search } = useFoodRecommendation()

    await search()

    expect(mocks.toast).toHaveBeenCalledWith(error, '搜尋搭配失敗')
    expect(isLoading.value).toBe(false)
  })

  it('載入中重複呼叫不會並發送出', async () => {
    let resolve: (value: unknown) => void = () => {}
    mocks.recommend.mockReturnValue(new Promise((r) => (resolve = r)))
    const { search } = useFoodRecommendation()

    const first = search()
    await search()
    resolve({ result: true, data: makeResult() })
    await first

    expect(mocks.recommend).toHaveBeenCalledTimes(1)
  })

  describe('範圍區', () => {
    function mountWithDietLog(remaining: Parameters<typeof makeDashboard>[0]) {
      mocks.hasModule.mockReturnValue(true)
      mocks.useDietLog.mockReturnValue({ dashboard: ref(makeDashboard(remaining)) })
      return useFoodRecommendation()
    }

    it('沒有 DIET_LOG 時不讀取飲食紀錄，欄位留空可手填', () => {
      const { rangeInputs } = useFoodRecommendation()

      expect(mocks.useDietLog).not.toHaveBeenCalled()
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
      const { rangeErrors, setRangeBound, search } = useFoodRecommendation()
      setRangeBound('protein', 'min', 50)
      setRangeBound('protein', 'max', 30)

      await search()

      expect(rangeErrors.value.protein).toBe('下限不可大於上限')
      expect(mocks.recommend).not.toHaveBeenCalled()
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
      const { selectedTemplateKeys, search } = useFoodRecommendation()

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
        useFoodRecommendation()

      toggleTemplate('staple_side_beverage', true)
      expect(selectedTemplateKeys.value).toHaveLength(3)
      expect(isTemplateLimitReached.value).toBe(true)

      toggleTemplate('single', false)
      expect(isTemplateLimitReached.value).toBe(false)
      expect(selectedTemplateKeys.value).toEqual(['staple_beverage', 'staple_side_beverage'])
    })

    it('預設選項缺分類而隱藏時，不計入勾選也不送出', async () => {
      mocks.categories = [{ id: 1, code: 'main_meal' }]
      mocks.recommend.mockResolvedValue({ result: true, data: makeResult() })
      const { templatePresets, selectedTemplateKeys, search } = useFoodRecommendation()

      expect(templatePresets.value.map((preset) => preset.key)).toEqual(['single'])
      expect(selectedTemplateKeys.value).toEqual(['single'])
      await search()

      expect(mocks.recommend.mock.calls[0]?.[0].templates).toEqual([{ slots: [{}] }])
    })

    it('一個都沒勾時不送出請求', async () => {
      const { toggleTemplate, search } = useFoodRecommendation()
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
      const { search } = useFoodRecommendation()
      await search()
      expect(mocks.recommend.mock.calls[0]?.[0].filters).toBeUndefined()
    })

    it('四組篩選對應到後端欄位：過敏原與 Category 排除、Vendor 與 Channel 只包含', async () => {
      const rec = useFoodRecommendation()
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
      const rec = useFoodRecommendation()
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
      const { vendorGroups } = useFoodRecommendation()
      expect(vendorGroups.value).toEqual([
        { channel: 'convenience_store', label: '便利商店', vendors: [{ id: 1, name: '全家' }] },
      ])
      mocks.vendors = []
      mocks.channelOptions = []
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
      } = useFoodRecommendation()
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
      const { selection, addBundleToSelection, search } = useFoodRecommendation()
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
      const rec = useFoodRecommendation()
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
      const rec = useFoodRecommendation()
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
      const rec = useFoodRecommendation()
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
        const rec = useFoodRecommendation()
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
      const rec = useFoodRecommendation()
      rec.toggleSelected(makeCard(1))
      await rec.search()
      await rec.shuffle()
      rec.goPrevious()

      expect(rec.selection.value.map((entry) => entry.card.food_id)).toEqual([1])
    })

    it('換一批失敗時維持目前批次與歷史', async () => {
      respond(1)
      const rec = useFoodRecommendation()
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
      const { isSlowSearch, search } = useFoodRecommendation()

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
      const { isSlowSearch, search } = useFoodRecommendation()

      await search()

      expect(vi.getTimerCount()).toBe(0)
      expect(isSlowSearch.value).toBe(false)
    })

    it('請求失敗時也清除計時器', async () => {
      vi.useFakeTimers()
      mocks.recommend.mockRejectedValue(new Error('boom'))
      const { isSlowSearch, search } = useFoodRecommendation()

      await search()

      expect(vi.getTimerCount()).toBe(0)
      expect(isSlowSearch.value).toBe(false)
    })

    it('換一批同樣不會並發，且同樣顯示慢速提示', async () => {
      vi.useFakeTimers()
      mocks.recommend.mockResolvedValueOnce({ result: true, data: makeResult() })
      const rec = useFoodRecommendation()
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
      const rec = useFoodRecommendation()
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
      const { result, search } = useFoodRecommendation()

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
            search = useFoodRecommendation().search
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
      const rec = useFoodRecommendation()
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
      const rec = useFoodRecommendation()

      await rec.search()

      expect(rec.isModuleDisabled.value).toBe(true)
      expect(rec.isOffline.value).toBe(false)
      expect(mocks.serverStore.markServerUnavailable).not.toHaveBeenCalled()
    })

    it('422 走既有錯誤提示，不進冷卻也不停用', async () => {
      const error = appError(422, 'VALIDATION_ERROR')
      mocks.recommend.mockRejectedValue(error)
      const rec = useFoodRecommendation()

      await rec.search()

      expect(mocks.toast).toHaveBeenCalledWith(error, '搜尋搭配失敗')
      expect(rec.isRateLimited.value).toBe(false)
      expect(rec.isModuleDisabled.value).toBe(false)
    })

    it('瀏覽器離線時 isOffline 為 true，search 與 shuffle 不發請求，範圍仍可調整', async () => {
      mocks.isOnline.value = false
      const rec = useFoodRecommendation()

      await rec.search()
      await rec.shuffle()
      rec.setRangeBound('calories', 'min', 123)

      expect(rec.isOffline.value).toBe(true)
      expect(mocks.recommend).not.toHaveBeenCalled()
      expect(rec.rangeInputs.value.calories.min).toBe(123)
    })

    it('伺服器連不上（502／504／status 0）標記伺服器不可用並視同離線', async () => {
      mocks.recommend.mockRejectedValue(appError(0, 'UNKNOWN'))
      const rec = useFoodRecommendation()

      await rec.search()

      expect(mocks.serverStore.markServerUnavailable).toHaveBeenCalled()
      expect(rec.isOffline.value).toBe(true)
      mocks.recommend.mockClear()
      await rec.search()
      expect(mocks.recommend).not.toHaveBeenCalled()
    })

    it('恢復連線後 isOffline 變 false，且不自動搜尋', async () => {
      mocks.isOnline.value = false
      const rec = useFoodRecommendation()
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
            search = useFoodRecommendation().search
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
})
