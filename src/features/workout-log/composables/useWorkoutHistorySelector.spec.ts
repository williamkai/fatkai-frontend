import { flushPromises, mount } from '@vue/test-utils'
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
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useExerciseSelector.spec.ts 的同類註解。
  shouldUseLocalMirror: { value: false },
  listMirrorRecords: vi.fn(),
  recordToItem: vi.fn(),
}))

vi.mock('@/composables/useBaseList', () => ({
  useBaseList: mocks.useBaseList,
}))

vi.mock('@/composables/useDebouncedCallback', () => ({
  useDebouncedCallback: mocks.useDebouncedCallback,
}))

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({ shouldReadLocalMirror: mocks.shouldUseLocalMirror }),
}))

vi.mock('../offline/mirrorRepository', () => ({
  listMirrorRecords: mocks.listMirrorRecords,
}))

vi.mock('./useWorkoutLog', () => ({
  recordToItem: mocks.recordToItem,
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
    mocks.shouldUseLocalMirror.value = false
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

  describe('本地優先讀取（未同步模組／本機優先偏好）', () => {
    beforeEach(() => {
      mocks.shouldUseLocalMirror.value = true
      const localLog = createWorkoutLog({ title: '本機課表', start_time: '2024-01-01T00:00:00Z' })
      mocks.listMirrorRecords.mockResolvedValue([{ id: 'fake-mirror-record' }])
      mocks.recordToItem.mockReturnValue(localLog)
    })

    it('開啟時直接查本地鏡像，不呼叫 useBaseList 的 fetchData', async () => {
      const selector = mountSelector()
      selector.visible.value = true
      await flushPromises()

      expect(mocks.listMirrorRecords).toHaveBeenCalledTimes(1)
      expect(mocks.fetchHistory).not.toHaveBeenCalled()
      expect(selector.state.historyLogs.value).toHaveLength(1)
      expect(selector.state.totalItems.value).toBe(1)
      selector.unmount()
    })

    it('待同步刪除的場次不出現在可匯入的歷史清單', async () => {
      mocks.listMirrorRecords.mockResolvedValue([
        { clientUuid: 'kept', syncStatus: 'synced' },
        { clientUuid: 'deleted', syncStatus: 'pending_delete' },
      ])
      mocks.recordToItem.mockImplementation((record: { clientUuid: string }) =>
        createWorkoutLog({ client_uuid: record.clientUuid }),
      )
      const selector = mountSelector()
      selector.visible.value = true
      await flushPromises()

      expect(selector.state.historyLogs.value.map((log) => log.client_uuid)).toEqual(['kept'])
      selector.unmount()
    })

    it('搜尋關鍵字時在本機清單過濾，不打 API 也不 debounce', async () => {
      const selector = mountSelector()
      selector.visible.value = true
      await flushPromises()
      mocks.listMirrorRecords.mockClear()

      selector.state.queryParams.keyword = '找不到的關鍵字'
      await flushPromises()

      expect(mocks.schedule).not.toHaveBeenCalled()
      expect(selector.state.historyLogs.value).toHaveLength(0)
      selector.unmount()
    })
  })

  describe('模式在同一個元件實例存活期間翻轉（M02 迴歸測試）', () => {
    it('由線上翻轉為本地模式後，寫入 queryParams.keyword 要作用在本地清單，不能殘留在切換前的物件上', async () => {
      const localLog = createWorkoutLog({ title: '本機課表', start_time: '2024-01-01T00:00:00Z' })
      mocks.listMirrorRecords.mockResolvedValue([{ id: 'fake-mirror-record' }])
      mocks.recordToItem.mockReturnValue(localLog)

      const selector = mountSelector()
      selector.visible.value = true
      await flushPromises()

      // 模擬 shouldReadLocalMirror 在同一個元件實例存活期間翻轉（例如 refresh token 換回
      // 不同的模組權限），不重新掛載元件。
      mocks.shouldUseLocalMirror.value = true
      await flushPromises()

      selector.state.queryParams.keyword = '找不到的關鍵字'
      await flushPromises()

      // 修復前：queryParams 綁死在切換前捕捉到的線上物件，這筆寫入不會影響本地清單過濾，
      // historyLogs 仍會是未過濾的 1 筆；修復後應正確過濾成 0 筆。
      expect(selector.state.historyLogs.value).toHaveLength(0)
      selector.unmount()
    })
  })
})
