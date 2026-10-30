import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IMAGE_TRANSFORM_DELETE_CONFIRM, POLL_INTERVAL_MS } from '../constants'
import { createJob } from '../test/fixtures'
import type { ImageTransformRead } from '../types'
import { useImageTransformList, type UseImageTransformListReturn } from './useImageTransformList'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  getById: vi.fn(),
  delete: vi.fn(),
  confirm: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

vi.mock('../api', () => ({
  imageTransformAPI: { list: mocks.list, getById: mocks.getById, delete: mocks.delete },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({
  ElMessageBox: { confirm: mocks.confirm },
  ElMessage: { success: mocks.success, error: mocks.error },
}))

function listResponse(items: ImageTransformRead[]): unknown {
  return {
    result: true,
    data: { items, total: items.length, page: 1, per_page: 20, total_pages: 1 },
  }
}

function mountList(): { state: UseImageTransformListReturn; unmount: () => void } {
  let captured: UseImageTransformListReturn | undefined
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useImageTransformList()
        return () => null
      },
    }),
  )
  if (!captured) throw new Error('useImageTransformList did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useImageTransformList', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.useFakeTimers()
    mocks.confirm.mockResolvedValue('confirm')
    mocks.delete.mockResolvedValue({ result: true, data: true })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('只輪詢 pending 的項目，全部結束後停止', async () => {
    mocks.list.mockResolvedValue(
      listResponse([createJob({ id: 2 }), createJob({ id: 1, status: 'succeeded' })]),
    )
    mocks.getById.mockResolvedValue({
      result: true,
      data: createJob({ id: 2, status: 'succeeded' }),
    })
    const { state, unmount } = mountList()
    await flushPromises()

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    expect(mocks.getById).toHaveBeenCalledTimes(1)
    expect(mocks.getById).toHaveBeenCalledWith(2)
    expect(state.list.value[0]?.status).toBe('succeeded')

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3)
    expect(mocks.getById).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('其中一筆輪詢失敗時，已完成的其他筆仍要套用到列表', async () => {
    mocks.list.mockResolvedValue(listResponse([createJob({ id: 3 }), createJob({ id: 2 })]))
    mocks.getById.mockImplementation((id: number) =>
      id === 3
        ? Promise.reject(new Error('503'))
        : Promise.resolve({ result: true, data: createJob({ id, status: 'succeeded' }) }),
    )
    const { state, unmount } = mountList()
    await flushPromises()

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)

    expect(state.list.value.find((item) => item.id === 2)?.status).toBe('succeeded')
    expect(state.list.value.find((item) => item.id === 3)?.status).toBe('pending')
    unmount()
  })

  it('第 1 頁 pending 達上限時標記', async () => {
    mocks.list.mockResolvedValue(
      listResponse([createJob({ id: 3 }), createJob({ id: 2 }), createJob({ id: 1 })]),
    )
    mocks.getById.mockImplementation((id: number) =>
      Promise.resolve({ result: true, data: createJob({ id }) }),
    )
    const { state, unmount } = mountList()
    await flushPromises()

    expect(state.isPendingLimitReached.value).toBe(true)
    unmount()
  })

  it('確認後刪除已結束的 Job，並透過 BaseList 更新列表', async () => {
    mocks.list
      .mockResolvedValueOnce(listResponse([createJob({ id: 7, status: 'succeeded' })]))
      .mockResolvedValueOnce(listResponse([]))
    const { state, unmount } = mountList()
    await flushPromises()

    expect(await state.handleDelete(7)).toBe(true)
    await flushPromises()

    expect(mocks.confirm).toHaveBeenCalledWith(
      IMAGE_TRANSFORM_DELETE_CONFIRM,
      '警告',
      expect.any(Object),
    )
    expect(mocks.delete).toHaveBeenCalledWith(7)
    expect(state.list.value).toEqual([])
    expect(state.total.value).toBe(0)
    expect(state.deletingId.value).toBeNull()
    expect(mocks.success).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('取消確認保留紀錄，不呼叫刪除或重新載入', async () => {
    mocks.list.mockResolvedValue(listResponse([createJob({ id: 7, status: 'failed' })]))
    mocks.confirm.mockRejectedValue('cancel')
    const { state, unmount } = mountList()
    await flushPromises()

    expect(await state.handleDelete(7)).toBe(false)

    expect(mocks.delete).not.toHaveBeenCalled()
    expect(mocks.list).toHaveBeenCalledTimes(1)
    expect(state.list.value[0]?.id).toBe(7)
    expect(state.deletingId.value).toBeNull()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('處理中的 Job 不開啟確認也不呼叫刪除', async () => {
    mocks.list.mockResolvedValue(listResponse([createJob({ id: 7 })]))
    const { state, unmount } = mountList()
    await flushPromises()

    expect(await state.handleDelete(7)).toBe(false)

    expect(mocks.confirm).not.toHaveBeenCalled()
    expect(mocks.delete).not.toHaveBeenCalled()
    unmount()
  })

  it('API 出錯保留紀錄，解除刪除狀態且只顯示一次錯誤', async () => {
    mocks.list.mockResolvedValue(listResponse([createJob({ id: 7, status: 'failed' })]))
    mocks.delete.mockRejectedValue(new Error('network down'))
    const { state, unmount } = mountList()
    await flushPromises()

    expect(await state.handleDelete(7)).toBe(false)

    expect(state.list.value[0]?.id).toBe(7)
    expect(state.deletingId.value).toBeNull()
    expect(mocks.list).toHaveBeenCalledTimes(1)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledTimes(1)
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })

  it('等待刪除 API 時擋下重複點擊', async () => {
    mocks.list.mockResolvedValue(listResponse([createJob({ id: 7, status: 'succeeded' })]))
    let finish: ((value: { result: boolean; data: boolean }) => void) | undefined
    mocks.delete.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const { state, unmount } = mountList()
    await flushPromises()

    const deleting = state.handleDelete(7)
    await flushPromises()
    expect(state.deletingId.value).toBe(7)
    expect(await state.handleDelete(7)).toBe(false)
    expect(mocks.delete).toHaveBeenCalledTimes(1)
    finish?.({ result: true, data: true })
    expect(await deleting).toBe(true)
    expect(state.deletingId.value).toBeNull()
    unmount()
  })

  it('刪除第 2 頁最後一筆時透過 BaseList 回到上一頁', async () => {
    mocks.list
      .mockResolvedValueOnce(listResponse([createJob({ id: 7, status: 'failed' })]))
      .mockResolvedValueOnce(listResponse([createJob({ id: 8, status: 'succeeded' })]))
    const { state, unmount } = mountList()
    await flushPromises()
    state.queryParams.page = 2

    expect(await state.handleDelete(7)).toBe(true)
    await flushPromises()

    expect(state.queryParams.page).toBe(1)
    expect(state.list.value[0]?.id).toBe(8)
    expect(mocks.list).toHaveBeenCalledTimes(2)
    unmount()
  })
})
