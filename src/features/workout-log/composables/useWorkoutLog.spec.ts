import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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
}))

vi.mock('../api', () => ({
  workoutLogAPI: {
    create: mocks.create,
    delete: mocks.delete,
    list: vi.fn(),
    update: mocks.update,
  },
}))

vi.mock('@/core/utils/paginatedFetch', () => ({
  fetchPaginatedRange: mocks.fetchPaginatedRange,
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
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
    expect(mocks.create).toHaveBeenCalledTimes(1)
    deferred.resolve({ result: true, data: createLog() })
    await Promise.all([first, second])

    expect(state.isSessionManagerOpen.value).toBe(false)
    expect(state.editingLog.value).toBeNull()
    expect(state.isSubmitting.value).toBe(false)
    expect(mocks.success).toHaveBeenCalledWith('訓練紀錄已儲存！💪')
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
})
