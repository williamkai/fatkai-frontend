import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { DEFAULT_RECOMMENDATION_REQUEST } from '../constants'
import { makeResult } from '../test/fixtures'
import { useFoodRecommendation } from './useFoodRecommendation'

const mocks = vi.hoisted(() => ({
  recommend: vi.fn(),
  toast: vi.fn(),
  error: vi.fn(),
  hasModule: vi.fn(),
  useDietLog: vi.fn(),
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
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: mocks.toast }))

describe('useFoodRecommendation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.hasModule.mockReturnValue(false)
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
})
