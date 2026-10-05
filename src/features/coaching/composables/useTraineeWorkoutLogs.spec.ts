import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useTraineeWorkoutLogs, type UseTraineeWorkoutLogsReturn } from './useTraineeWorkoutLogs'

const mocks = vi.hoisted(() => ({ list: vi.fn() }))

vi.mock('../api', () => ({ traineeWorkoutLogAPI: { list: mocks.list } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: vi.fn() }))

function mountLogs(relationshipId: number): {
  state: UseTraineeWorkoutLogsReturn
  unmount: () => void
} {
  let captured: UseTraineeWorkoutLogsReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useTraineeWorkoutLogs(relationshipId)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useTraineeWorkoutLogs did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useTraineeWorkoutLogs', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.list.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
  })

  it('以關係 id 載入，學員 id 不由前端傳入', async () => {
    const { unmount } = mountLogs(8)
    await flushPromises()
    expect(mocks.list).toHaveBeenCalledWith(8, expect.objectContaining({ page: 1, per_page: 10 }))
    unmount()
  })

  it('設定日期區間會回到第一頁並重新查詢；清除區間則移除篩選', async () => {
    const { state, unmount } = mountLogs(8)
    await flushPromises()

    state.queryParams.page = 3
    state.dateRange.value = ['2026-10-01', '2026-10-05']
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith(
      8,
      expect.objectContaining({ page: 1, start_date: '2026-10-01', end_date: '2026-10-05' }),
    )

    state.dateRange.value = null
    await flushPromises()
    expect(state.queryParams.start_date).toBeUndefined()
    expect(state.queryParams.end_date).toBeUndefined()
    unmount()
  })
})
