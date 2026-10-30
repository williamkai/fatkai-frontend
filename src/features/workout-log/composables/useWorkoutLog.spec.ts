import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { AppError } from '@/core/http/errors'
import type { ExerciseCatalogMirrorRecord } from '@/features/exercise-library/offline/types'
import type { WorkoutSessionMirrorRecord } from '../offline/types'
import type { CreateWorkoutLogData, WorkoutLogItem } from '../types'
import { useWorkoutLog, type UseWorkoutLogReturn } from './useWorkoutLog'

const mocks = vi.hoisted(() => ({
  confirmAndDelete: vi.fn(),
  create: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
  fetchPaginatedRange: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
  warning: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  // 這份測試檔專測「已同步」讀寫路徑；本機分支另有獨立 describe 覆蓋。
  shouldUseLocalMirror: { value: false },
  shouldUseOnlinePath: { value: true },
  createOffline: vi.fn(),
  updateOffline: vi.fn(),
  deleteOffline: vi.fn(),
  listOffline: vi.fn(),
  resolveExerciseServerId: vi.fn(),
  syncNow: vi.fn(),
  pendingCount: { value: 0 },
  isSyncing: { value: false },
  markServerAvailable: vi.fn(),
  markServerUnavailable: vi.fn(),
}))

// 預設模擬 PWA standalone：既有情境測的是 PWA 裝置的離線降級行為；非 PWA 強制走線上路徑
// 的行為（不 fallback 寫本地）另外用獨立測試涵蓋，比照 useDietLogSync.spec.ts 的做法。
const isPwaStandaloneRef: Ref<boolean> = ref(true)

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: isPwaStandaloneRef }),
}))

vi.mock('@/stores/serverAvailability', () => ({
  useServerAvailabilityStore: () => ({
    isServerAvailable: true,
    markServerAvailable: mocks.markServerAvailable,
    markServerUnavailable: mocks.markServerUnavailable,
  }),
}))

vi.mock('../api', () => ({
  workoutLogAPI: {
    create: mocks.create,
    delete: mocks.delete,
    list: vi.fn(),
    update: mocks.update,
  },
}))

vi.mock('@/core/utils/paginatedFetch', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/core/utils/paginatedFetch')>()),
  fetchPaginatedRange: mocks.fetchPaginatedRange,
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
}))

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({ shouldReadLocalMirror: mocks.shouldUseLocalMirror }),
}))

vi.mock('./useWorkoutLogSync', () => ({
  useWorkoutLogSync: () => ({
    shouldUseOnlinePath: mocks.shouldUseOnlinePath,
    createOffline: mocks.createOffline,
    updateOffline: mocks.updateOffline,
    deleteOffline: mocks.deleteOffline,
    syncNow: mocks.syncNow,
    pendingCount: mocks.pendingCount,
    isSyncing: mocks.isSyncing,
  }),
}))

vi.mock('@/features/exercise-library/composables/useExerciseCatalogSync', () => ({
  useExerciseCatalogSync: () => ({
    listOffline: mocks.listOffline,
    searchOffline: vi.fn(),
    createOffline: vi.fn(),
  }),
}))

// resolveExerciseByNumericId／resolveOnlineExerciseId 的邏輯已收斂進 catalogStack.ts，這裡的假
// 實作沿用真實邏輯（依 mocks.listOffline 目前設定的目錄快取查找），讓既有測試對 mocks.listOffline
// 的設定不用改。
vi.mock('@/features/exercise-library/offline/pushQueue', () => ({
  resolveExerciseServerId: mocks.resolveExerciseServerId,
  resolveExerciseByNumericId: async (
    exerciseId: number,
  ): Promise<ExerciseCatalogMirrorRecord | null> => {
    const records: ExerciseCatalogMirrorRecord[] = await mocks.listOffline()
    if (exerciseId > 0) return records.find((r) => r.serverId === exerciseId) ?? null
    return records.find((r) => localIdFromClientUuid(r.clientUuid) === exerciseId) ?? null
  },
  resolveOnlineExerciseId: async (exerciseId: number): Promise<number | null> => {
    if (exerciseId > 0) return exerciseId
    const records: ExerciseCatalogMirrorRecord[] = await mocks.listOffline()
    const match = records.find((r) => localIdFromClientUuid(r.clientUuid) === exerciseId)
    if (!match) return null
    return mocks.resolveExerciseServerId(match.clientUuid)
  },
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
    warning: mocks.warning,
  },
}))

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function createLog(): WorkoutLogItem {
  return {
    id: 9,
    client_uuid: 'workout-log-client-uuid-1',
    updated_at: '2026-01-01T00:00:00Z',
    user_id: 1,
    title: '腿部訓練',
    note: null,
    start_time: '2026-07-25T04:00:00Z',
    end_time: '2026-07-25T05:00:00Z',
    total_volume: 500,
    duration_minutes: 60,
    sets: [],
  }
}

function createPayload(): CreateWorkoutLogData {
  return {
    title: '腿部訓練',
    start_time: '2026-07-25T04:00:00Z',
    end_time: '2026-07-25T05:00:00Z',
    sets: [{ exercise_id: 1, weight: 100, reps: 5 }],
  }
}

interface MountedWorkoutLog {
  state: UseWorkoutLogReturn
  unmount: () => void
}

function mountWorkoutLog(): MountedWorkoutLog {
  let captured: UseWorkoutLogReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useWorkoutLog()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Workout Log composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useWorkoutLog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isPwaStandaloneRef.value = true
    mocks.shouldUseLocalMirror.value = false
    mocks.shouldUseOnlinePath.value = true
    mocks.listOffline.mockResolvedValue([])
    mocks.resolveExerciseServerId.mockResolvedValue(null)
    mocks.confirmAndDelete.mockResolvedValue(true)
    mocks.create.mockResolvedValue({ result: true, data: createLog() })
    mocks.delete.mockResolvedValue({ result: true, data: true })
    mocks.fetchPaginatedRange.mockResolvedValue({
      items: [createLog()],
      total: 1,
      incomplete: false,
    })
    mocks.update.mockResolvedValue({ result: true, data: createLog() })
  })

  it('掛載時計算週區間並載入資料', async () => {
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()

    expect(state.dateRange.value.start).not.toBe('')
    expect(state.dateRange.value.end).not.toBe('')
    expect(mocks.fetchPaginatedRange).toHaveBeenCalledWith(
      expect.objectContaining({
        maxItems: 500,
        perPage: 100,
        fetchPage: expect.any(Function),
        isStale: expect.any(Function),
      }),
    )
    expect(state.logs.value).toEqual([createLog()])
    expect(state.total.value).toBe(1)
    unmount()
  })

  it('自訂區間清單依 CUSTOM_LOG_LIST_PAGE_SIZE 分頁，logs 更新後頁碼重置', async () => {
    const manyLogs = Array.from({ length: 45 }, (_, i) => ({
      ...createLog(),
      id: i + 1,
      client_uuid: `workout-log-client-uuid-${i + 1}`,
    }))
    mocks.fetchPaginatedRange.mockResolvedValueOnce({
      items: manyLogs,
      total: 45,
      incomplete: false,
    })
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()

    expect(state.logs.value).toHaveLength(45)
    expect(state.customListPage.value).toBe(1)
    expect(state.customPagedLogs.value).toHaveLength(20)
    expect(state.customPagedLogs.value[0]!.id).toBe(1)

    state.customListPage.value = 3
    await flushPromises()
    expect(state.customPagedLogs.value).toHaveLength(5)
    expect(state.customPagedLogs.value[0]!.id).toBe(41)

    // 換一批資料（例如切換日期區間重新載入）後，頁碼應該重置，避免卡在超出新資料範圍的舊頁碼
    mocks.fetchPaginatedRange.mockResolvedValueOnce({
      items: [createLog()],
      total: 1,
      incomplete: false,
    })
    await state.fetchWorkoutLogs()
    await flushPromises()
    expect(state.customListPage.value).toBe(1)
    unmount()
  })

  it('range 超過上限時保留 partial data 並顯示警告', async () => {
    mocks.fetchPaginatedRange.mockResolvedValueOnce({
      items: [createLog()],
      total: 700,
      incomplete: true,
    })
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()

    expect(state.isRangeIncomplete.value).toBe(true)
    expect(mocks.warning).toHaveBeenCalledWith(
      '此區間超過可載入上限（500），僅顯示部分紀錄，請縮小日期範圍',
    )
    unmount()
  })

  it('Session 送出期間忽略重複操作，成功後關閉 Manager', async () => {
    const deferred = createDeferred<unknown>()
    mocks.create.mockReturnValue(deferred.promise)
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()
    state.startWorkout()
    const payload = createPayload()

    const first = state.handleSessionSubmit(payload)
    const second = state.handleSessionSubmit(payload)

    expect(state.isSubmitting.value).toBe(true)
    // exercise_id 解析（即使是正數、同步可判斷）仍會讓 createLog 先過一次 microtask 才真正呼叫 API。
    await flushPromises()
    expect(mocks.create).toHaveBeenCalledTimes(1)
    deferred.resolve({ result: true, data: createLog() })
    await Promise.all([first, second])

    expect(state.isSessionManagerOpen.value).toBe(false)
    expect(state.editingLog.value).toBeNull()
    expect(state.isSubmitting.value).toBe(false)
    expect(mocks.success).toHaveBeenCalledWith('訓練紀錄已儲存！💪')
    unmount()
  })

  it('新增失敗後在同一個表單重試，沿用同一個 client_uuid；成功或重新開啟才換新', async () => {
    mocks.create
      .mockRejectedValueOnce(new Error('response lost'))
      .mockResolvedValueOnce({ result: true, data: createLog() })
      .mockResolvedValueOnce({ result: true, data: createLog() })
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()
    state.startWorkout()

    await state.handleSessionSubmit(createPayload()) // 失敗：表單維持開啟
    await state.handleSessionSubmit(createPayload()) // 重試成功
    state.startWorkout() // 重新開啟新表單
    await state.handleSessionSubmit(createPayload())

    const [first, retry, next] = mocks.create.mock.calls.map(
      (call) => (call[0] as CreateWorkoutLogData).client_uuid,
    )
    expect(first).toEqual(expect.any(String))
    expect(retry).toBe(first)
    expect(next).toEqual(expect.any(String))
    expect(next).not.toBe(first)
    unmount()
  })

  it('線上送出連不上伺服器降級成本機草稿時，草稿沿用同一個 client_uuid', async () => {
    mocks.create.mockRejectedValueOnce(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()

    await state.createLog(createPayload())

    const sentUuid = (mocks.create.mock.calls[0]?.[0] as CreateWorkoutLogData).client_uuid
    expect(sentUuid).toEqual(expect.any(String))
    expect(mocks.createOffline).toHaveBeenCalledWith(expect.anything(), sentUuid)
    unmount()
  })

  it('本機草稿寫入失敗時顯示錯誤並回傳 false', async () => {
    mocks.shouldUseOnlinePath.value = false
    const error = new Error('IndexedDB quota')
    mocks.createOffline.mockRejectedValueOnce(error)
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()

    await expect(state.createLog(createPayload())).resolves.toBe(false)

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '本機儲存失敗')
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })

  it('舊場次送出等待期間使用者關閉並開了新場次，舊送出成功不能把新場次的 Manager 關掉', async () => {
    const deferred = createDeferred<unknown>()
    mocks.create.mockReturnValue(deferred.promise)
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()
    state.startWorkout()

    const submitting = state.handleSessionSubmit(createPayload())
    await flushPromises()
    state.isSessionManagerOpen.value = false // 使用者關閉
    await flushPromises()
    state.handleQuickCreate('2026-07-25') // 再開新場次（有未保存內容）
    await flushPromises()
    deferred.resolve({ result: true, data: createLog() })
    await submitting

    expect(state.isSessionManagerOpen.value).toBe(true)
    unmount()
  })

  it('更新失敗時保留 Manager 與 editing log 供重試', async () => {
    const error = new Error('Update failed')
    mocks.update.mockRejectedValueOnce(error)
    const log = createLog()
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()
    state.openEditSession(log)

    await state.handleSessionSubmit(createPayload())

    expect(state.isSessionManagerOpen.value).toBe(true)
    expect(state.editingLog.value).toStrictEqual(log)
    expect(state.isSubmitting.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '更新失敗')
    unmount()
  })

  it('自訂區間不完整時不載入，完整後才抓資料', async () => {
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()
    mocks.fetchPaginatedRange.mockClear()
    state.viewMode.value = 'custom'
    state.dateRange.value = { start: '', end: '' }
    await flushPromises()
    mocks.fetchPaginatedRange.mockClear()

    state.handleDateRangeUpdate({ start: '2026-07-01', end: '' })
    expect(mocks.fetchPaginatedRange).not.toHaveBeenCalled()

    state.handleDateRangeUpdate({
      start: '2026-07-01',
      end: '2026-07-31',
    })
    await flushPromises()
    expect(mocks.fetchPaginatedRange).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('新增與更新收到 result=false 時保留畫面且不誤報成功', async () => {
    mocks.create.mockResolvedValueOnce({
      result: false,
      data: null,
      message: '新增資料無效',
    })
    mocks.update.mockResolvedValueOnce({
      result: false,
      data: null,
      message: '更新資料無效',
    })
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()
    mocks.fetchPaginatedRange.mockClear()

    await expect(state.createLog(createPayload())).resolves.toBe(false)
    await expect(state.updateLog(9, createPayload())).resolves.toBe(false)

    expect(mocks.error).toHaveBeenNthCalledWith(1, '新增資料無效')
    expect(mocks.error).toHaveBeenNthCalledWith(2, '更新資料無效')
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.fetchPaginatedRange).not.toHaveBeenCalled()
    unmount()
  })

  it('PWA 裝置：連不上伺服器時降級寫本機草稿，不當作單純失敗', async () => {
    mocks.create.mockRejectedValueOnce(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()

    const ok = await state.createLog(createPayload())

    expect(ok).toBe(true)
    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(1)
    expect(mocks.createOffline).toHaveBeenCalledTimes(1)
    expect(mocks.warning).toHaveBeenCalledWith('目前連不上伺服器，已先存在本機，恢復連線後自動同步')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('非 PWA 裝置：連不上伺服器時不 fallback 寫本機，維持顯示錯誤', async () => {
    isPwaStandaloneRef.value = false
    mocks.create.mockRejectedValueOnce(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()

    const ok = await state.createLog(createPayload())

    expect(ok).toBe(false)
    expect(mocks.markServerUnavailable).not.toHaveBeenCalled()
    expect(mocks.createOffline).not.toHaveBeenCalled()
    unmount()
  })

  it('createLog／updateLog：sets 帶負數 exercise_id（本機未同步動作）時，會先解析成伺服器 id 再送出', async () => {
    const clientUuid = 'exercise-client-uuid-1'
    const localId = localIdFromClientUuid(clientUuid)
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid,
        serverId: null,
        isPublic: true,
        creatorId: 1,
        parentId: null,
        imageUrl: null,
        syncStatus: 'pending_create',
        name: '手打動作',
        part: '胸',
        exerciseType: null,
        description: null,
      },
    ])
    mocks.resolveExerciseServerId.mockResolvedValue(77)
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()
    const payload = {
      title: '訓練',
      start_time: '2026-07-25T04:00:00Z',
      sets: [{ exercise_id: localId, weight: 100, reps: 5 }],
    }

    await expect(state.createLog(payload)).resolves.toBe(true)
    expect(mocks.create).toHaveBeenCalledWith({
      ...payload,
      client_uuid: expect.any(String),
      sets: [{ exercise_id: 77, weight: 100, reps: 5 }],
    })

    await expect(state.updateLog(9, payload)).resolves.toBe(true)
    expect(mocks.update).toHaveBeenCalledWith(9, {
      ...payload,
      sets: [{ exercise_id: 77, weight: 100, reps: 5 }],
    })
    unmount()
  })

  it('createLog／updateLog：動作解析失敗（本機未同步動作一直推不上去）時，整筆中止不呼叫 API', async () => {
    const clientUuid = 'exercise-client-uuid-2'
    const localId = localIdFromClientUuid(clientUuid)
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid,
        serverId: null,
        isPublic: true,
        creatorId: 1,
        parentId: null,
        imageUrl: null,
        syncStatus: 'pending_create',
        name: '手打動作',
        part: '胸',
        exerciseType: null,
        description: null,
      },
    ])
    mocks.resolveExerciseServerId.mockResolvedValue(null)
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()
    const payload = {
      title: '訓練',
      start_time: '2026-07-25T04:00:00Z',
      sets: [{ exercise_id: localId, weight: 100, reps: 5 }],
    }

    await expect(state.createLog(payload)).resolves.toBe(false)
    expect(mocks.error).toHaveBeenCalledWith('找不到該動作，請重新挑選')
    expect(mocks.create).not.toHaveBeenCalled()

    await expect(state.updateLog(9, payload)).resolves.toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
    unmount()
  })

  it('createLog 補推未同步動作時連不上伺服器，降級存成本機草稿，不顯示找不到', async () => {
    const clientUuid = 'exercise-client-uuid-3'
    const localId = localIdFromClientUuid(clientUuid)
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid,
        serverId: null,
        isPublic: true,
        creatorId: 1,
        parentId: null,
        imageUrl: null,
        syncStatus: 'pending_create',
        name: '手打動作',
        part: '胸',
        exerciseType: null,
        description: null,
      },
    ])
    mocks.shouldUseOnlinePath.value = true
    mocks.resolveExerciseServerId.mockRejectedValue(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()
    const payload = {
      title: '訓練',
      start_time: '2026-07-25T04:00:00Z',
      sets: [{ exercise_id: localId, weight: 100, reps: 5 }],
    }

    await expect(state.createLog(payload)).resolves.toBe(true)
    expect(mocks.error).not.toHaveBeenCalledWith('找不到該動作，請重新挑選')
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(1)
    expect(mocks.createOffline).toHaveBeenCalledTimes(1)
    expect(mocks.warning).toHaveBeenCalledWith('目前連不上伺服器，已先存在本機，恢復連線後自動同步')
    unmount()
  })

  it('刪除收到 result=false 時回傳 false，不執行成功刷新', async () => {
    mocks.confirmAndDelete.mockImplementationOnce(
      async (run: () => Promise<boolean>, options: { afterSuccess?: () => Promise<void> }) => {
        const result = await run()
        if (result) await options.afterSuccess?.()
        return result
      },
    )
    mocks.delete.mockResolvedValueOnce({
      result: false,
      data: false,
      message: '紀錄已不存在',
    })
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()
    mocks.fetchPaginatedRange.mockClear()

    await expect(state.deleteLog(9)).resolves.toBe(false)

    expect(mocks.error).toHaveBeenCalledWith('紀錄已不存在')
    expect(mocks.fetchPaginatedRange).not.toHaveBeenCalled()
    unmount()
  })

  it('轉出同步狀態，供畫面顯示「待同步 N 筆」與立即同步', async () => {
    mocks.pendingCount.value = 3
    const { state, unmount } = mountWorkoutLog()

    expect(state.pendingCount.value).toBe(3)
    expect(state.isSyncing.value).toBe(false)
    await state.syncNow()
    expect(mocks.syncNow).toHaveBeenCalledTimes(1)
    mocks.pendingCount.value = 0
    unmount()
  })

  it('週／月導覽依模式移動，custom 模式不改 anchor', async () => {
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()
    const initial = new Date(2026, 6, 25)
    state.anchorDate.value = initial
    await flushPromises()

    state.navigateDate(1)
    expect(state.anchorDate.value.getDate()).toBe(1)

    state.viewMode.value = 'month'
    await flushPromises()
    const month = state.anchorDate.value.getMonth()
    state.navigateDate(-1)
    expect(state.anchorDate.value.getMonth()).toBe((month + 11) % 12)

    state.viewMode.value = 'custom'
    await flushPromises()
    const customAnchor = state.anchorDate.value.getTime()
    state.navigateDate(1)
    expect(state.anchorDate.value.getTime()).toBe(customAnchor)
    unmount()
  })

  it('月檢視在 1/31 往後切月不會溢位跳過 2 月', async () => {
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()
    state.viewMode.value = 'month'
    state.anchorDate.value = new Date(2026, 0, 31)
    await flushPromises()

    state.navigateDate(1)
    expect(state.anchorDate.value.getFullYear()).toBe(2026)
    expect(state.anchorDate.value.getMonth()).toBe(1)

    state.anchorDate.value = new Date(2026, 2, 31)
    state.navigateDate(-1)
    expect(state.anchorDate.value.getMonth()).toBe(1)
    unmount()
  })

  it('quick create 與 start/edit 初始化 Manager 狀態', async () => {
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()
    const log = createLog()

    state.handleQuickCreate('2026-07-20', '背部訓練')
    expect(state.targetDate.value).toBe('2026-07-20')
    expect(state.defaultTitle.value).toBe('背部訓練')
    expect(state.editingLog.value).toBeNull()

    state.openEditSession(log)
    expect(state.editingLog.value).toStrictEqual(log)
    state.startWorkout()
    expect(state.editingLog.value).toBeNull()
    expect(state.defaultTitle.value).toBe('日常訓練')
    expect(state.isSessionManagerOpen.value).toBe(true)
    unmount()
  })

  it('PWA 線上模式（mirrorRecords 未訂閱為空）：updateLog 連不上伺服器降級時直接讀 Dexie，不報找不到', async () => {
    await offlineDb.workoutSessionMirror.clear()
    await offlineDb.workoutSessionMirror.put(mirrorRow({ serverId: 10, syncStatus: 'synced' }))
    mocks.update.mockRejectedValueOnce(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()

    const ok = await state.updateLog(10, { title: '腿部訓練（修改）' })

    expect(ok).toBe(true)
    expect(mocks.error).not.toHaveBeenCalledWith('找不到該訓練紀錄')
    expect(mocks.updateOffline).toHaveBeenCalledWith(
      'session-1',
      expect.objectContaining({ title: '腿部訓練（修改）' }),
    )
    unmount()
  })

  it('PWA 線上模式（mirrorRecords 未訂閱為空）：deleteLog 連不上伺服器降級時直接讀 Dexie 排入待同步刪除', async () => {
    await offlineDb.workoutSessionMirror.clear()
    await offlineDb.workoutSessionMirror.put(mirrorRow({ serverId: 10, syncStatus: 'synced' }))
    mocks.confirmAndDelete.mockImplementation(
      async (
        run: () => Promise<boolean | void>,
        options: { onError?: (err: unknown) => void | Promise<void> },
      ): Promise<boolean> => {
        try {
          return (await run()) !== false
        } catch (err) {
          await options.onError?.(err)
          return false
        }
      },
    )
    mocks.delete.mockRejectedValueOnce(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()

    await state.deleteLog(10)

    expect(mocks.deleteOffline).toHaveBeenCalledWith('session-1')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })
})

/**
 * liveQuery 的初次 emit／後續更新是透過 Dexie 內部真正的非同步排程（不是單純 microtask），
 * 只靠 flushPromises() 偶爾攔不到，所以每輪額外讓出一個真正的 macrotask（setTimeout）再重試。
 * 用實際經過時間（而非固定重試次數）當終止條件：全量測試平行跑時每個 macrotask 實際耗時會
 * 隨機器負載拉長，固定次數在滿載時會太早放棄，改成 wall-clock deadline 才不受負載影響。
 * 比照 useBodyMetricPage.spec.ts 的同名 helper。
 */
async function waitUntil(predicate: () => boolean, timeoutMs = 10000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (!predicate()) {
    if (Date.now() >= deadline) {
      if (!predicate()) throw new Error('waitUntil: condition never became true')
      return
    }
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

/** 預設週檢視是以「今天」算區間，固定寫死過去日期會隨系統日期推移而落到範圍外，改用「今天」動態產生 */
function todayIso(hour: number): string {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour).toISOString()
}

function mirrorRow(
  overrides: Partial<WorkoutSessionMirrorRecord> = {},
): WorkoutSessionMirrorRecord {
  return {
    clientUuid: 'session-1',
    serverId: null,
    title: '腿部訓練',
    note: null,
    startTime: todayIso(4),
    endTime: todayIso(5),
    sets: [
      {
        exerciseServerId: 3,
        exerciseClientUuid: null,
        exerciseName: '深蹲',
        exercisePart: '腿',
        weight: 60,
        reps: 8,
        rpe: 8,
        restSeconds: 90,
      },
    ],
    syncStatus: 'pending_create',
    ...overrides,
  }
}

describe('useWorkoutLog（本機優先分支：shouldUseLocalMirror = true）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    isPwaStandaloneRef.value = true
    await offlineDb.workoutSessionMirror.clear()
    mocks.shouldUseLocalMirror.value = true
    mocks.shouldUseOnlinePath.value = false
    mocks.listOffline.mockResolvedValue([])
    mocks.confirmAndDelete.mockImplementation(
      async (
        run: () => Promise<boolean | void>,
        options: { afterSuccess?: () => void | Promise<void> },
      ): Promise<boolean> => {
        const outcome = await run()
        if (outcome === false) return false
        await options.afterSuccess?.()
        return true
      },
    )
  })

  it('讀取：畫面反映本地鏡像，never-synced 的 id 用 clientUuid 雜湊出的穩定負數', async () => {
    await offlineDb.workoutSessionMirror.put(mirrorRow())
    const { state, unmount } = mountWorkoutLog()

    await waitUntil(() => state.logs.value.length > 0)

    expect(state.logs.value).toHaveLength(1)
    expect(state.logs.value[0]?.id).toBe(localIdFromClientUuid('session-1'))
    expect(state.logs.value[0]?.id).toBeLessThan(0)
    expect(state.logs.value[0]?.total_volume).toBe(480) // 60 * 8
    unmount()
  })

  it('讀取：待同步刪除的場次不顯示在列表', async () => {
    await offlineDb.workoutSessionMirror.bulkPut([
      mirrorRow({ clientUuid: 'kept' }),
      mirrorRow({ clientUuid: 'deleted', serverId: 9, syncStatus: 'pending_delete' }),
    ])
    const { state, unmount } = mountWorkoutLog()

    await waitUntil(() => state.logs.value.length > 0)
    await flushPromises()

    expect(state.logs.value.map((log) => log.client_uuid)).toEqual(['kept'])
    unmount()
  })

  it('createLog：未開啟同步時走 createOffline，動作以正數 id 解析為伺服器參照', async () => {
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'ex-1',
        serverId: 3,
        name: '深蹲',
        part: '腿',
        exerciseType: '槓鈴',
        description: null,
        isPublic: true,
        creatorId: null,
        parentId: null,
        imageUrl: null,
        syncStatus: 'synced',
      },
    ])
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()

    const ok = await state.createLog({
      title: '腿部訓練',
      start_time: '2026-07-25T04:00:00Z',
      sets: [{ exercise_id: 3, weight: 60, reps: 8 }],
    })

    expect(ok).toBe(true)
    expect(mocks.createOffline).toHaveBeenCalledWith(
      expect.objectContaining({
        sets: [
          expect.objectContaining({
            exerciseServerId: 3,
            exerciseClientUuid: null,
            weight: 60,
            reps: 8,
          }),
        ],
      }),
      expect.any(String),
    )
    expect(mocks.create).not.toHaveBeenCalled()
    unmount()
  })

  it('createLog：動作以本機合成負數 id 解析為 clientUuid 參照（尚未推送的自訂動作）', async () => {
    const customExerciseId = localIdFromClientUuid('ex-custom')
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'ex-custom',
        serverId: null,
        name: '自訂划船',
        part: '背',
        exerciseType: null,
        description: null,
        isPublic: true,
        creatorId: null,
        parentId: null,
        imageUrl: null,
        syncStatus: 'pending_create',
      },
    ])
    const { state, unmount } = mountWorkoutLog()
    await flushPromises()

    await state.createLog({
      title: '背部訓練',
      start_time: '2026-07-25T04:00:00Z',
      sets: [{ exercise_id: customExerciseId, weight: 40, reps: 10 }],
    })

    expect(mocks.createOffline).toHaveBeenCalledWith(
      expect.objectContaining({
        sets: [
          expect.objectContaining({ exerciseServerId: null, exerciseClientUuid: 'ex-custom' }),
        ],
      }),
      expect.any(String),
    )
    unmount()
  })

  it('updateLog／deleteLog：從沒推送過的紀錄（負數 id）改走本機，不管 shouldUseOnlinePath', async () => {
    mocks.shouldUseOnlinePath.value = true // 就算「已同步」條件成立，never-synced 一樣走本機
    await offlineDb.workoutSessionMirror.put(mirrorRow())
    const { state, unmount } = mountWorkoutLog()
    await waitUntil(() => state.logs.value.length > 0)
    const id = state.logs.value[0]!.id

    const updated = await state.updateLog(id, {
      title: '腿部訓練（修改）',
      start_time: '2026-07-25T04:00:00Z',
    })
    expect(updated).toBe(true)
    expect(mocks.updateOffline).toHaveBeenCalledWith('session-1', expect.any(Object))
    expect(mocks.update).not.toHaveBeenCalled()

    const deleted = await state.deleteLog(id)
    expect(deleted).toBe(true)
    expect(mocks.deleteOffline).toHaveBeenCalledWith('session-1')
    expect(mocks.delete).not.toHaveBeenCalled()
    unmount()
  })

  it('編輯期間背景同步取得 serverId，舊負數 id 仍能更新及刪除同一列', async () => {
    await offlineDb.workoutSessionMirror.put(mirrorRow())
    const { state, unmount } = mountWorkoutLog()
    await waitUntil(() => state.logs.value.length > 0)
    const log = state.logs.value[0]!
    state.openEditSession(log)
    await offlineDb.workoutSessionMirror.update('session-1', { serverId: 42, syncStatus: 'synced' })
    await waitUntil(() => state.logs.value[0]?.id === 42)
    await state.handleSessionSubmit(createPayload())
    expect(mocks.updateOffline).toHaveBeenCalledWith('session-1', expect.any(Object))
    expect(state.isSessionManagerOpen.value).toBe(false)
    expect(await state.deleteLog(log.id)).toBe(true)
    expect(mocks.deleteOffline).toHaveBeenCalledWith('session-1')
    unmount()
  })

  it('shouldUseLocalMirror 與 shouldUseOnlinePath 同時為 true：線上直送成功後直接把 API 回應寫入本機鏡像，不打 /sync', async () => {
    // PWA 安裝＋同步開啟＋有網路的最常見狀態：讀走本機鏡像，寫卻直送 API，兩者互相獨立。
    mocks.shouldUseOnlinePath.value = true
    const createdItem = createLog()
    const updatedItem = {
      ...createLog(),
      id: 10,
      client_uuid: 'session-1',
      title: '腿部訓練（修改）',
    }
    mocks.create.mockResolvedValue({ result: true, data: createdItem })
    mocks.update.mockResolvedValue({ result: true, data: updatedItem })
    mocks.delete.mockResolvedValue({ result: true, data: true })
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'ex-1',
        serverId: 3,
        name: '深蹲',
        part: '腿',
        exerciseType: '槓鈴',
        description: null,
        isPublic: true,
        creatorId: null,
        parentId: null,
        imageUrl: null,
        syncStatus: 'synced',
      },
    ])
    await offlineDb.workoutSessionMirror.put(mirrorRow({ serverId: 10 }))
    const { state, unmount } = mountWorkoutLog()
    await waitUntil(() => state.logs.value.length > 0)

    await state.createLog({
      title: '腿部訓練',
      start_time: '2026-07-25T04:00:00Z',
      sets: [{ exercise_id: 3, weight: 60, reps: 8 }],
    })
    expect(mocks.create).toHaveBeenCalled()
    expect(mocks.syncNow).not.toHaveBeenCalled()
    const createdRow = await offlineDb.workoutSessionMirror.get(createdItem.client_uuid)
    expect(createdRow?.syncStatus).toBe('synced')

    await state.updateLog(10, { title: '腿部訓練（修改）' })
    expect(mocks.update).toHaveBeenCalled()
    expect(mocks.syncNow).not.toHaveBeenCalled()
    const updatedRow = await offlineDb.workoutSessionMirror.get('session-1')
    expect(updatedRow?.title).toBe('腿部訓練（修改）')

    await state.deleteLog(10)
    expect(mocks.delete).toHaveBeenCalled()
    expect(mocks.syncNow).not.toHaveBeenCalled()
    expect(await offlineDb.workoutSessionMirror.get('session-1')).toBeUndefined()

    unmount()
  })

  it('updateLog：線上直送因連不上伺服器失敗時，降級改寫本機鏡像那一列並標記伺服器不可用', async () => {
    mocks.shouldUseOnlinePath.value = true
    mocks.update.mockRejectedValueOnce(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    await offlineDb.workoutSessionMirror.put(mirrorRow({ serverId: 10 }))
    const { state, unmount } = mountWorkoutLog()
    await waitUntil(() => state.logs.value.length > 0)

    const ok = await state.updateLog(10, { title: '腿部訓練（修改）' })

    expect(ok).toBe(true)
    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(1)
    expect(mocks.warning).toHaveBeenCalledWith('目前連不上伺服器，已先存在本機，恢復連線後自動同步')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    expect(mocks.updateOffline).toHaveBeenCalledWith(
      'session-1',
      expect.objectContaining({ title: '腿部訓練（修改）' }),
    )
    unmount()
  })

  it('deleteLog：線上直送因連不上伺服器失敗時，降級排入待同步刪除並標記伺服器不可用', async () => {
    mocks.shouldUseOnlinePath.value = true
    mocks.confirmAndDelete.mockImplementation(
      async (
        run: () => Promise<boolean | void>,
        options: { onError?: (err: unknown) => void | Promise<void> },
      ): Promise<boolean> => {
        try {
          const outcome = await run()
          return outcome !== false
        } catch (err) {
          await options.onError?.(err)
          return false
        }
      },
    )
    mocks.delete.mockRejectedValueOnce(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    await offlineDb.workoutSessionMirror.put(mirrorRow({ serverId: 10 }))
    const { state, unmount } = mountWorkoutLog()
    await waitUntil(() => state.logs.value.length > 0)

    await state.deleteLog(10)

    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(1)
    expect(mocks.deleteOffline).toHaveBeenCalledWith('session-1')
    expect(mocks.warning).toHaveBeenCalledWith('目前連不上伺服器，已排入待同步刪除')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })
})
