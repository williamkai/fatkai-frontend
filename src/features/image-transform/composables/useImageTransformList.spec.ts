import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POLL_INTERVAL_MS } from '../constants'
import { createJob } from '../test/fixtures'
import type { ImageTransformRead } from '../types'
import { useImageTransformList, type UseImageTransformListReturn } from './useImageTransformList'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  getById: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

vi.mock('../api', () => ({
  imageTransformAPI: { list: mocks.list, getById: mocks.getById },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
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
    vi.clearAllMocks()
    vi.useFakeTimers()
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
})
