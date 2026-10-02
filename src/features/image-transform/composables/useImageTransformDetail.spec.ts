import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { IMAGE_TRANSFORM_DELETE_CONFIRM, POLL_INTERVAL_MS } from '../constants'
import { createJob } from '../test/fixtures'
import {
  useImageTransformDetail,
  type UseImageTransformDetailReturn,
} from './useImageTransformDetail'

const mocks = vi.hoisted(() => ({
  getById: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  error: vi.fn(),
  delete: vi.fn(),
  confirm: vi.fn(),
  success: vi.fn(),
}))

vi.mock('../api', () => ({ imageTransformAPI: { getById: mocks.getById, delete: mocks.delete } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error, success: mocks.success },
  ElMessageBox: { confirm: mocks.confirm },
}))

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
    vi.resetAllMocks()
    vi.useFakeTimers()
    mocks.confirm.mockResolvedValue('confirm')
    mocks.delete.mockResolvedValue({ result: true, data: true })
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

  it.each(['succeeded', 'failed'] as const)('刪除 %s Job 後清掉詳情並停止輪詢', async (status) => {
    mocks.getById.mockResolvedValue({ result: true, data: createJob({ status }) })
    const { state, unmount } = mountDetail()
    await flushPromises()

    expect(await state.handleDelete()).toBe(true)

    expect(mocks.confirm).toHaveBeenCalledWith(
      IMAGE_TRANSFORM_DELETE_CONFIRM,
      '刪除確認',
      expect.any(Object),
    )
    expect(mocks.delete).toHaveBeenCalledWith(12)
    expect(state.job.value).toBeNull()
    expect(state.isDeleting.value).toBe(false)
    expect(state.isPolling.value).toBe(false)
    expect(mocks.success).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3)
    expect(mocks.getById).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('取消刪除保留詳情，不顯示錯誤', async () => {
    mocks.getById.mockResolvedValue({ result: true, data: createJob({ status: 'failed' }) })
    mocks.confirm.mockRejectedValue('cancel')
    const { state, unmount } = mountDetail()
    await flushPromises()

    expect(await state.handleDelete()).toBe(false)

    expect(state.job.value?.status).toBe('failed')
    expect(state.isDeleting.value).toBe(false)
    expect(mocks.delete).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('處理中的 Job 不可刪除，繼續正常輪詢', async () => {
    mocks.getById.mockResolvedValue({ result: true, data: createJob() })
    const { state, unmount } = mountDetail()
    await flushPromises()

    expect(await state.handleDelete()).toBe(false)

    expect(mocks.confirm).not.toHaveBeenCalled()
    expect(mocks.delete).not.toHaveBeenCalled()
    expect(state.isPolling.value).toBe(true)
    unmount()
  })

  it('API 出錯保留詳情並解除刪除狀態，錯誤只處理一次', async () => {
    mocks.getById.mockResolvedValue({ result: true, data: createJob({ status: 'succeeded' }) })
    mocks.delete.mockRejectedValue(new Error('network down'))
    const { state, unmount } = mountDetail()
    await flushPromises()

    expect(await state.handleDelete()).toBe(false)

    expect(state.job.value?.status).toBe('succeeded')
    expect(state.isDeleting.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledTimes(1)
    expect(mocks.error).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })

  it('後端回傳未成功時不清掉詳情、不顯示成功訊息', async () => {
    mocks.getById.mockResolvedValue({ result: true, data: createJob({ status: 'failed' }) })
    mocks.delete.mockResolvedValue({ result: false, data: false, message: '刪除失敗' })
    const { state, unmount } = mountDetail()
    await flushPromises()

    expect(await state.handleDelete()).toBe(false)

    expect(state.job.value?.status).toBe('failed')
    expect(mocks.error).toHaveBeenCalledTimes(1)
    expect(mocks.success).not.toHaveBeenCalled()
    expect(state.isDeleting.value).toBe(false)
    unmount()
  })

  it('確認視窗尚未結束時擋下重複刪除', async () => {
    mocks.getById.mockResolvedValue({ result: true, data: createJob({ status: 'succeeded' }) })
    let confirm: ((value: string) => void) | undefined
    mocks.confirm.mockReturnValue(
      new Promise<string>((resolve) => {
        confirm = resolve
      }),
    )
    const { state, unmount } = mountDetail()
    await flushPromises()

    const deleting = state.handleDelete()
    expect(state.isDeleting.value).toBe(true)
    expect(await state.handleDelete()).toBe(false)
    expect(mocks.confirm).toHaveBeenCalledTimes(1)
    confirm?.('confirm')
    expect(await deleting).toBe(true)
    expect(mocks.delete).toHaveBeenCalledTimes(1)
    expect(state.isDeleting.value).toBe(false)
    unmount()
  })
})
