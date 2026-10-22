import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { useRecommendationBlocklistSearch } from './useRecommendationBlocklistSearch'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  add: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  toast: vi.fn(),
  isOnline: { value: true },
}))

vi.mock('@/features/food-library/api', () => ({ foodItemAPI: { list: mocks.list } }))
vi.mock('../api', () => ({ recommendationBlocklistAPI: { add: mocks.add } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: mocks.toast }))
vi.mock('@/core/device/useOnlineStatus', async () => {
  const { toRef } = await import('vue')
  mocks.isOnline = reactive({ value: true })
  return { useOnlineStatus: () => ({ isOnline: toRef(mocks.isOnline, 'value') }) }
})
vi.mock('element-plus', () => ({ ElMessage: { success: mocks.success, error: mocks.error } }))

function food(id: number) {
  return { id, name: `食物${id}` } as never
}

describe('useRecommendationBlocklistSearch', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    mocks.isOnline.value = true
    mocks.list.mockResolvedValue({
      result: true,
      data: { items: [food(1)], total: 1, page: 1, per_page: 12, total_pages: 1 },
    })
  })
  afterEach(() => vi.useRealTimers())

  it('沒有關鍵字時不查詢；輸入後只搜尋公開食物', async () => {
    const search = useRecommendationBlocklistSearch()
    expect(search.hasKeyword.value).toBe(false)

    search.onKeywordInput('生雞蛋')
    await vi.advanceTimersByTimeAsync(600)
    await flushPromises()

    expect(mocks.list).toHaveBeenCalledOnce()
    expect(mocks.list.mock.calls[0]?.[0]).toMatchObject({ keyword: '生雞蛋', scope: 'public' })
    expect(search.foodList.value).toHaveLength(1)
  })

  it('清除關鍵字時在途舊請求不會回填，且 isLoading 立即復原', async () => {
    let resolveOld: (v: unknown) => void = () => {}
    mocks.list.mockImplementationOnce(() => new Promise((r) => (resolveOld = r)))
    const search = useRecommendationBlocklistSearch()
    search.onKeywordInput('蛋')
    await vi.advanceTimersByTimeAsync(600)
    expect(search.isLoading.value).toBe(true)

    search.clearKeyword()
    await flushPromises()
    expect(search.isLoading.value).toBe(false)

    resolveOld({
      result: true,
      data: { items: [food(9)], total: 1, page: 1, per_page: 12, total_pages: 1 },
    })
    await flushPromises()

    expect(search.foodList.value).toEqual([])
    expect(search.total.value).toBe(0)
    expect(mocks.list).toHaveBeenCalledOnce()
  })

  it('清除關鍵字會清空結果且不再查詢', async () => {
    const search = useRecommendationBlocklistSearch()
    search.onKeywordInput('蛋')
    await vi.advanceTimersByTimeAsync(600)
    await flushPromises()

    search.clearKeyword()
    await vi.advanceTimersByTimeAsync(10)

    expect(search.foodList.value).toEqual([])
    expect(mocks.list).toHaveBeenCalledOnce()
  })

  it('加入成功後標記為已加入並提示', async () => {
    mocks.add.mockResolvedValue({ result: true, data: true })
    const search = useRecommendationBlocklistSearch()

    expect(await search.addToBlocklist(food(1))).toBe(true)

    expect(mocks.add).toHaveBeenCalledWith(1)
    expect(search.isAdded(1)).toBe(true)
    expect(mocks.success).toHaveBeenCalled()
    expect(await search.addToBlocklist(food(1))).toBe(false)
    expect(mocks.add).toHaveBeenCalledOnce()
  })

  it('後端回失敗或離線時不標記已加入', async () => {
    mocks.add.mockResolvedValue({ result: false, message: '失敗', data: null })
    const search = useRecommendationBlocklistSearch()

    expect(await search.addToBlocklist(food(2))).toBe(false)
    expect(search.isAdded(2)).toBe(false)
    expect(mocks.error).toHaveBeenCalledWith('失敗')

    mocks.isOnline.value = false
    expect(await search.addToBlocklist(food(3))).toBe(false)
    expect(mocks.add).toHaveBeenCalledOnce()
  })
})
