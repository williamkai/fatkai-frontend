import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_RECOMMENDATION_REQUEST } from '../constants'
import { makeResult } from '../test/fixtures'
import { useFoodRecommendation } from './useFoodRecommendation'

const mocks = vi.hoisted(() => ({
  recommend: vi.fn(),
  toast: vi.fn(),
  error: vi.fn(),
}))

vi.mock('../api', () => ({ foodRecommendationAPI: { recommend: mocks.recommend } }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: mocks.toast }))

describe('useFoodRecommendation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('search 以預設範圍呼叫 API 並保存結果', async () => {
    const data = makeResult()
    mocks.recommend.mockResolvedValue({ result: true, data })
    const { result, isLoading, search } = useFoodRecommendation()

    await search()

    expect(mocks.recommend).toHaveBeenCalledWith(DEFAULT_RECOMMENDATION_REQUEST)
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
})
