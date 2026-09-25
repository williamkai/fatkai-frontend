import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { POLL_INTERVAL_MS } from '../constants'
import { createJob } from '../test/fixtures'
import {
  useImageTransformDetail,
  type UseImageTransformDetailReturn,
} from './useImageTransformDetail'

const mocks = vi.hoisted(() => ({
  getById: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  error: vi.fn(),
}))

vi.mock('../api', () => ({ imageTransformAPI: { getById: mocks.getById } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))

function mountDetail(jobId = 12): { state: UseImageTransformDetailReturn; unmount: () => void } {
  let captured: UseImageTransformDetailReturn | undefined
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useImageTransformDetail(jobId)
        return () => null
      },
    }),
  )
  if (!captured) throw new Error('useImageTransformDetail did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useImageTransformDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('pending 時輪詢，succeeded 後停止', async () => {
    mocks.getById.mockResolvedValueOnce({ result: true, data: createJob() }).mockResolvedValueOnce({
      result: true,
      data: createJob({ status: 'succeeded', result_url: '/v1/files/public/result.jpg' }),
    })
    const { state, unmount } = mountDetail()
    await flushPromises()
    expect(state.isPolling.value).toBe(true)

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    expect(state.job.value?.status).toBe('succeeded')
    expect(state.isPolling.value).toBe(false)

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3)
    expect(mocks.getById).toHaveBeenCalledTimes(2)
    unmount()
  })

  it('已結束的 Job 不輪詢', async () => {
    mocks.getById.mockResolvedValue({
      result: true,
      data: createJob({ status: 'failed', error_message: '處理逾時，請重新上傳' }),
    })
    const { state, unmount } = mountDetail()
    await flushPromises()

    expect(state.job.value?.error_message).toBe('處理逾時，請重新上傳')
    expect(state.isPolling.value).toBe(false)
    unmount()
  })

  it('404 設定 notFound，不額外跳 toast', async () => {
    mocks.getById.mockRejectedValue(
      new AppError({ message: 'not found', code: 'RES_NOT_FOUND', status: 404, handled: false }),
    )
    const { state, unmount } = mountDetail()
    await flushPromises()

    expect(state.notFound.value).toBe(true)
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('輪詢出錯時停止並標記中斷，可手動重新整理', async () => {
    mocks.getById
      .mockResolvedValueOnce({ result: true, data: createJob() })
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce({ result: true, data: createJob() })
    const { state, unmount } = mountDetail()
    await flushPromises()

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    expect(state.isPolling.value).toBe(false)
    expect(state.isPollInterrupted.value).toBe(true)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledTimes(1)

    await state.refreshJob()
    expect(state.isPollInterrupted.value).toBe(false)
    expect(state.isPolling.value).toBe(true)
    unmount()
  })

  it('無效 id 直接視為找不到', async () => {
    const { state, unmount } = mountDetail(Number.NaN)
    await flushPromises()

    expect(state.notFound.value).toBe(true)
    expect(mocks.getById).not.toHaveBeenCalled()
    unmount()
  })
  it('輪詢中手動重新整理立刻補查一次', async () => {
    mocks.getById.mockResolvedValueOnce({ result: true, data: createJob() }).mockResolvedValueOnce({
      result: true,
      data: createJob({ status: 'succeeded', result_url: '/v1/files/public/result.jpg' }),
    })
    const { state, unmount } = mountDetail()
    await flushPromises()

    await state.refreshJob()
    expect(mocks.getById).toHaveBeenCalledTimes(2)
    expect(state.job.value?.status).toBe('succeeded')
    expect(state.isPolling.value).toBe(false)
    expect(state.isRefreshing.value).toBe(false)
    unmount()
  })
})
