import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BLOCKLIST_BATCH_MAX } from '../constants'
import { makeCard } from '../test/fixtures'
import {
  useRecommendationBlockMarks,
  type UseRecommendationBlockMarksReturn,
} from './useRecommendationBlockMarks'

const mocks = vi.hoisted(() => ({
  addMany: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  isOnline: { value: true },
}))

vi.mock('../api', () => ({ recommendationBlocklistAPI: { addMany: mocks.addMany } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('@/core/device/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: ref(mocks.isOnline.value) }),
}))
vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error, success: mocks.success, warning: mocks.warning },
}))

function setup(): UseRecommendationBlockMarksReturn {
  let api!: UseRecommendationBlockMarksReturn
  mount(
    defineComponent({
      setup() {
        api = useRecommendationBlockMarks()
        return () => h('div')
      },
    }),
  )
  return api
}

describe('useRecommendationBlockMarks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.isOnline.value = true
  })

  it('toggleMark 標記與取消標記，順序保留', () => {
    const api = setup()
    api.toggleMark(makeCard(1))
    api.toggleMark(makeCard(2))
    api.toggleMark(makeCard(1))
    expect(api.markedIds.value).toEqual([2])
  })

  it('標記超過批次上限時拒絕並提示', () => {
    const api = setup()
    for (let id = 1; id <= BLOCKLIST_BATCH_MAX; id++) api.toggleMark(makeCard(id))
    api.toggleMark(makeCard(BLOCKLIST_BATCH_MAX + 1))
    expect(api.markedIds.value).toHaveLength(BLOCKLIST_BATCH_MAX)
    expect(api.isLimitReached.value).toBe(true)
    expect(mocks.warning).toHaveBeenCalledOnce()
  })

  it('submitMarks 一次批次送出全部標記，成功後記入已排除並清空標記', async () => {
    mocks.addMany.mockResolvedValue({ result: true, data: { affected_count: 2 } })
    const api = setup()
    api.toggleMark(makeCard(1))
    api.toggleMark(makeCard(2))

    const ok = await api.submitMarks()

    expect(ok).toBe(true)
    expect(mocks.addMany).toHaveBeenCalledTimes(1)
    expect(mocks.addMany).toHaveBeenCalledWith([1, 2])
    expect(api.markedIds.value).toEqual([])
    expect([...api.blockedIds.value]).toEqual([1, 2])
    expect(mocks.success).toHaveBeenCalledOnce()
  })

  it('送出失敗時保留標記並顯示錯誤，不記入已排除', async () => {
    const failure = new Error('boom')
    mocks.addMany.mockRejectedValue(failure)
    const api = setup()
    api.toggleMark(makeCard(1))

    const ok = await api.submitMarks()
    await flushPromises()

    expect(ok).toBe(false)
    expect(api.markedIds.value).toEqual([1])
    expect(api.blockedIds.value.size).toBe(0)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(failure, '加入黑名單失敗')
    expect(api.isSubmitting.value).toBe(false)
  })

  it('沒有標記或離線時不送出', async () => {
    const api = setup()
    expect(await api.submitMarks()).toBe(false)

    mocks.isOnline.value = false
    const offline = setup()
    offline.toggleMark(makeCard(1))
    expect(await offline.submitMarks()).toBe(false)
    expect(mocks.addMany).not.toHaveBeenCalled()
  })
})
