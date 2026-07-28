import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { WorkoutLogItem, WorkoutLogQueryParams } from '../types'
import { createWorkoutLog } from '../test/fixtures'
import {
  useWorkoutHistorySelector,
  type UseWorkoutHistorySelectorReturn,
} from './useWorkoutHistorySelector'

const mocks = vi.hoisted(() => ({
  cancel: vi.fn(),
  changePage: vi.fn(),
  fetchHistory: vi.fn(),
  schedule: vi.fn(),
  useBaseList: vi.fn(),
  useDebouncedCallback: vi.fn(),
}))

vi.mock('@/composables/useBaseList', () => ({
  useBaseList: mocks.useBaseList,
}))

vi.mock('@/composables/useDebouncedCallback', () => ({
  useDebouncedCallback: mocks.useDebouncedCallback,
}))

interface MountedSelector {
  state: UseWorkoutHistorySelectorReturn
  visible: ReturnType<typeof ref<boolean>>
  unmount: () => void
}

function mountSelector(initialVisible = false): MountedSelector {
  const visible = ref(initialVisible)
  let captured: UseWorkoutHistorySelectorReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useWorkoutHistorySelector(visible)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Workout history selector was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
    visible,
  }
}

describe('useWorkoutHistorySelector', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const queryParams = reactive<WorkoutLogQueryParams>({
      keyword: '',
      page: 1,
      per_page: 10,
    })
    mocks.useBaseList.mockReturnValue({
      changePage: mocks.changePage,
      fetchData: mocks.fetchHistory,
      isLoading: ref(false),
      list: ref<WorkoutLogItem[]>([createWorkoutLog()]),
      queryParams,
      total: ref(1),
    })
    mocks.useDebouncedCallback.mockReturnValue({
      cancel: mocks.cancel,
      flush: vi.fn(),
      schedule: mocks.schedule,
    })
  })

  it('採用固定 history query 與 useBaseList 契約', () => {
    const selector = mountSelector()

    expect(mocks.useBaseList).toHaveBeenCalledWith(expect.any(Object), {
      keyword: '',
      page: 1,
      per_page: 10,
    })
    expect(selector.state.historyLogs.value).toHaveLength(1)
    expect(selector.state.totalItems.value).toBe(1)
    selector.state.changePage(2)
    expect(mocks.changePage).toHaveBeenCalledWith(2)
    selector.unmount()
  })

  it('開啟時重設搜尋與頁碼，只立即載入一次', async () => {
    const selector = mountSelector()
    selector.state.queryParams.keyword = '深蹲'
    selector.state.queryParams.page = 3
    await Promise.resolve()
    mocks.schedule.mockClear()

    selector.visible.value = true
    await Promise.resolve()

    expect(selector.state.queryParams).toMatchObject({ keyword: '', page: 1 })
    expect(mocks.cancel).toHaveBeenCalledTimes(1)
    expect(mocks.fetchHistory).toHaveBeenCalledTimes(1)
    expect(mocks.schedule).not.toHaveBeenCalled()
    selector.unmount()
  })

  it('只有 Drawer 開啟時的使用者搜尋才 debounce', async () => {
    const selector = mountSelector()

    selector.state.queryParams.keyword = '關閉時不查'
    await Promise.resolve()
    expect(mocks.schedule).not.toHaveBeenCalled()

    selector.visible.value = true
    await Promise.resolve()
    mocks.schedule.mockClear()
    selector.state.queryParams.keyword = '臥推'
    await Promise.resolve()
    expect(mocks.schedule).toHaveBeenCalledTimes(1)
    selector.unmount()
  })

  it('關閉時取消尚未執行的搜尋', async () => {
    const selector = mountSelector(true)
    selector.visible.value = false
    await Promise.resolve()

    expect(mocks.cancel).toHaveBeenCalledTimes(1)
    selector.unmount()
  })
})
