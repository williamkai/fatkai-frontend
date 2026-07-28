import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DIET_LOG_BATCH_MAX_ITEMS } from '@/core/constants'
import type { DailyDietDashboard, DietLogItem } from '../types'
import { useDietLog, type UseDietLogReturn } from './useDietLog'

const mocks = vi.hoisted(() => ({
  confirmAndDelete: vi.fn(),
  createBatch: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
  getDashboard: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  dietLogAPI: {
    createBatch: mocks.createBatch,
    delete: mocks.delete,
    getDashboard: mocks.getDashboard,
    update: mocks.update,
  },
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

vi.mock('@/core/utils/date', () => ({
  formatDateLocal: (): string => '2026-07-25',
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

function createDashboard(targetDate = '2026-07-25'): DailyDietDashboard {
  return {
    target_date: targetDate,
    meal_groups: [],
    macro_ratio: {
      protein_calories: 0,
      fat_calories: 0,
      carbs_calories: 0,
      protein_ratio: 0,
      fat_ratio: 0,
      carbs_ratio: 0,
    },
    nutrition_target_comparison: null,
  }
}

interface MountedDietLog {
  state: UseDietLogReturn
  unmount: () => void
}

function mountDietLog(): MountedDietLog {
  let captured: UseDietLogReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useDietLog()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Diet Log composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useDietLog', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.confirmAndDelete.mockResolvedValue(true)
    mocks.createBatch.mockResolvedValue({
      result: true,
      data: [] as DietLogItem[],
    })
    mocks.delete.mockResolvedValue({ result: true, data: undefined })
    mocks.getDashboard.mockResolvedValue({
      result: true,
      data: createDashboard(),
    })
    mocks.update.mockResolvedValue({ result: true, data: {} })
  })

  it('快速切換日期時，較晚回來的舊 Dashboard 不覆蓋最新結果', async () => {
    const first = createDeferred<{ result: true; data: DailyDietDashboard }>()
    const second = createDeferred<{ result: true; data: DailyDietDashboard }>()
    mocks.getDashboard.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { state, unmount } = mountDietLog()

    state.selectedDate.value = '2026-07-26'
    await flushPromises()
    second.resolve({ result: true, data: createDashboard('2026-07-26') })
    await flushPromises()
    first.resolve({ result: true, data: createDashboard('2026-07-25') })
    await flushPromises()

    expect(mocks.getDashboard).toHaveBeenNthCalledWith(2, {
      target_date: '2026-07-26',
    })
    expect(state.dashboard.value?.target_date).toBe('2026-07-26')
    expect(state.loading.value).toBe(false)
    unmount()
  })

  it('載入失敗時清空舊 Dashboard 並交由共用 feedback', async () => {
    const error = new Error('Dashboard failed')
    mocks.getDashboard.mockRejectedValueOnce(error)
    const { state, unmount } = mountDietLog()
    await flushPromises()

    expect(state.dashboard.value).toBeNull()
    expect(state.loading.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      error,
      '載入資料失敗，請稍後再試',
      { silentCodes: ['RES_NOT_FOUND'] },
    )
    unmount()
  })

  it('空批次與超過上限皆不呼叫 API', async () => {
    const { state, unmount } = mountDietLog()
    await flushPromises()
    mocks.createBatch.mockClear()

    await expect(state.createBatchLog({ items: [] })).resolves.toBe(false)
    await expect(
      state.createBatchLog({
        items: Array.from({ length: DIET_LOG_BATCH_MAX_ITEMS + 1 }, (_, index) => ({
          food_item_id: index + 1,
          serving_count: 1,
          meal_type: 'breakfast' as const,
        })),
      }),
    ).resolves.toBe(false)

    expect(mocks.createBatch).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenNthCalledWith(1, '請至少加入一筆食物')
    expect(mocks.warning).toHaveBeenNthCalledWith(
      2,
      `單次最多送出 ${DIET_LOG_BATCH_MAX_ITEMS} 筆紀錄`,
    )
    unmount()
  })

  it('批次 API 回傳 result=false 時使用後端訊息且不回報成功', async () => {
    mocks.createBatch.mockResolvedValueOnce({
      result: false,
      message: '批次資料無效',
      data: null,
    })
    const { state, unmount } = mountDietLog()
    await flushPromises()

    await expect(
      state.createBatchLog({
        items: [{ food_item_id: 1, serving_count: 1, meal_type: 'breakfast' as const }],
      }),
    ).resolves.toBe(false)

    expect(mocks.error).toHaveBeenCalledWith('批次資料無效')
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })

  it('批次成功回傳 true；transport 失敗則回傳 false 並可重試', async () => {
    const error = new Error('Network failed')
    const { state, unmount } = mountDietLog()
    await flushPromises()
    const payload = {
      items: [{ food_item_id: 1, serving_count: 1, meal_type: 'breakfast' as const }],
    }

    await expect(state.createBatchLog(payload)).resolves.toBe(true)
    mocks.createBatch.mockRejectedValueOnce(error)
    await expect(state.createBatchLog(payload)).resolves.toBe(false)

    expect(mocks.success).toHaveBeenCalledWith('成功記錄飲食！')
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '新增紀錄失敗')
    unmount()
  })

  it('更新成功後刷新 Dashboard；失敗時不重複顯示成功', async () => {
    const error = new Error('Update failed')
    const { state, unmount } = mountDietLog()
    await flushPromises()
    mocks.getDashboard.mockClear()

    await state.updateLog(9, { serving_count: 2 })
    mocks.update.mockRejectedValueOnce(error)
    await state.updateLog(9, { serving_count: 3 })

    expect(mocks.update).toHaveBeenNthCalledWith(1, 9, { serving_count: 2 })
    expect(mocks.getDashboard).toHaveBeenCalledTimes(1)
    expect(mocks.success).toHaveBeenCalledTimes(1)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '更新失敗')
    unmount()
  })

  it('刪除委派共用 confirm flow，成功後刷新 Dashboard', async () => {
    const { state, unmount } = mountDietLog()
    await flushPromises()

    await state.deleteLog(9)

    expect(mocks.confirmAndDelete).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        message: '確定要刪除這筆紀錄嗎？數值將被扣除。',
        successMessage: '已刪除紀錄',
        afterSuccess: expect.any(Function),
      }),
    )
    const execute = mocks.confirmAndDelete.mock.calls[0]?.[0] as (() => Promise<void>) | undefined
    await execute?.()
    expect(mocks.delete).toHaveBeenCalledWith(9)
    unmount()
  })

  it('更新與刪除的 result=false 不刷新 Dashboard 且保留後端訊息', async () => {
    mocks.update.mockResolvedValueOnce({
      result: false,
      message: '份量無效',
      data: null,
    })
    mocks.delete.mockResolvedValueOnce({ result: false, data: undefined })
    mocks.confirmAndDelete.mockImplementationOnce(
      async (run: () => Promise<boolean | void>): Promise<boolean> => (await run()) !== false,
    )
    const { state, unmount } = mountDietLog()
    await flushPromises()
    mocks.getDashboard.mockClear()

    await state.updateLog(9, { serving_count: 0 })
    await expect(state.deleteLog(9)).resolves.toBe(false)

    expect(mocks.error).toHaveBeenNthCalledWith(1, '份量無效')
    expect(mocks.error).toHaveBeenNthCalledWith(2, '刪除失敗')
    expect(mocks.getDashboard).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })
})
