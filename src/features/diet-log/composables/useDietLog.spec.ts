import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DIET_LOG_BATCH_MAX_ITEMS } from '@/features/diet-log/constants'
import { offlineDb } from '@/offline/storage/db'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { AppError } from '@/core/http/errors'
import { SystemModuleCode } from '@/core/types'
import type { FoodCatalogMirrorRecord } from '@/features/food-library/offline/types'
import type { DietLogMirrorRecord } from '../offline/types'
import type { BatchCreateDietLogData, DailyDietDashboard, DietLogItem } from '../types'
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
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  // 這份測試檔專測「已同步」讀寫路徑；本機分支另有獨立 describe 覆蓋。用兩個獨立開關分別代表
  // DIET_LOG／BODY_METRIC 兩個模組，因為 localBodyMetricSnapshot 要求兩者都能讀本地才使用本地體態鏡像。
  shouldUseLocalMirror: { value: false },
  bodyMetricLocal: { value: false },
  shouldUseOnlinePath: { value: true },
  createOffline: vi.fn(),
  updateOffline: vi.fn(),
  deleteOffline: vi.fn(),
  listOffline: vi.fn(),
  listOfflineByServerIds: vi.fn(),
  getFoodByClientUuid: vi.fn(),
  resolveFoodServerId: vi.fn(),
  syncNow: vi.fn(),
  markServerAvailable: vi.fn(),
  markServerUnavailable: vi.fn(),
  pendingCount: { value: 0 },
  isSyncing: { value: false },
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

vi.mock('@/core/utils/date', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/core/utils/date')>()
  return { ...actual, todayTpeYmd: (): string => '2026-07-25' }
})

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: (code: SystemModuleCode) => ({
    shouldReadLocalMirror:
      code === SystemModuleCode.BODY_METRIC ? mocks.bodyMetricLocal : mocks.shouldUseLocalMirror,
  }),
}))

vi.mock('./useDietLogSync', () => ({
  useDietLogSync: () => ({
    shouldUseOnlinePath: mocks.shouldUseOnlinePath,
    createOffline: mocks.createOffline,
    updateOffline: mocks.updateOffline,
    deleteOffline: mocks.deleteOffline,
    syncNow: mocks.syncNow,
    pendingCount: mocks.pendingCount,
    isSyncing: mocks.isSyncing,
  }),
}))

vi.mock('@/features/food-library/composables/useFoodCatalogSync', () => ({
  useFoodCatalogSync: () => ({
    listOffline: mocks.listOffline,
    listOfflineByServerIds: mocks.listOfflineByServerIds,
    searchOffline: vi.fn(),
    createOffline: vi.fn(),
  }),
}))

vi.mock('@/features/food-library/offline/mirrorRepository', () => ({
  getByClientUuid: mocks.getFoodByClientUuid,
}))

// resolveFoodByNumericId／resolveOnlineFoodItemId 的邏輯已收斂進 catalogStack.ts，這裡的假實作
// 沿用真實邏輯（依 mocks.listOffline 目前設定的目錄快取查找），讓既有測試對 mocks.listOffline
// 的設定不用改。
vi.mock('@/features/food-library/offline/pushQueue', () => ({
  resolveFoodServerId: mocks.resolveFoodServerId,
  resolveFoodByNumericId: async (foodItemId: number): Promise<FoodCatalogMirrorRecord | null> => {
    const records: FoodCatalogMirrorRecord[] = await mocks.listOffline()
    if (foodItemId > 0) return records.find((r) => r.serverId === foodItemId) ?? null
    return records.find((r) => localIdFromClientUuid(r.clientUuid) === foodItemId) ?? null
  },
  resolveOnlineFoodItemId: async (foodItemId: number): Promise<number | null> => {
    if (foodItemId > 0) return foodItemId
    const records: FoodCatalogMirrorRecord[] = await mocks.listOffline()
    const match = records.find((r) => localIdFromClientUuid(r.clientUuid) === foodItemId)
    if (!match) return null
    return mocks.resolveFoodServerId(match.clientUuid)
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { user_uuid: 'u-1' } }),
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
    isPwaStandaloneRef.value = true
    mocks.shouldUseLocalMirror.value = false
    mocks.bodyMetricLocal.value = false
    mocks.shouldUseOnlinePath.value = true
    mocks.listOffline.mockResolvedValue([])
    setupFoodLookupMocks()
    mocks.resolveFoodServerId.mockResolvedValue(null)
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

  it('PWA 裝置：連不上伺服器（非單純網路事件）時降級寫本機草稿，不當作單純失敗', async () => {
    const record: FoodCatalogMirrorRecord = {
      clientUuid: 'food-client-uuid-1',
      serverId: 10,
      isPublic: true,
      creatorId: 1,
      parentId: null,
      imageUrl: null,
      syncStatus: 'synced',
      updatedAt: '2026-01-01T00:00:00Z',
      name: '雞胸肉',
      brand: null,
      vendors: [],
      categoryId: null,
      categoryName: null,
      caffeine: null,
      allergens: null,
      description: null,
      servingAmount: 100,
      servingUnit: 'g',
      totalServings: 1,
      calories: 165,
      protein: 31,
      fat: 3.6,
      carbohydrates: 0,
      saturatedFat: null,
      transFat: null,
      sugar: null,
      fiber: null,
      sodium: 74,
    }
    mocks.listOffline.mockResolvedValue([record])
    mocks.createBatch.mockRejectedValueOnce(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountDietLog()
    await flushPromises()

    const ok = await state.createBatchLog({
      items: [{ food_item_id: 10, serving_count: 1, meal_type: 'breakfast' }],
    })

    expect(ok).toBe(true)
    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(1)
    expect(mocks.createOffline).toHaveBeenCalledTimes(1)
    expect(mocks.warning).toHaveBeenCalledWith('目前連不上伺服器，已先存在本機，恢復連線後自動同步')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('批次每筆都帶 client_uuid；連不上伺服器降級草稿時沿用同一組，basket 項目已有的 UUID 不被覆寫', async () => {
    const record = { clientUuid: 'food-client-uuid-1', serverId: 10, name: '雞胸肉' }
    mocks.listOffline.mockResolvedValue([record])
    mocks.createBatch.mockRejectedValueOnce(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountDietLog()
    await flushPromises()

    await state.createBatchLog({
      items: [
        {
          food_item_id: 10,
          serving_count: 1,
          meal_type: 'breakfast',
          client_uuid: 'basket-uuid-1',
        },
        { food_item_id: 10, serving_count: 2, meal_type: 'breakfast' },
      ],
    })

    const sent = (mocks.createBatch.mock.calls[0]?.[0] as BatchCreateDietLogData).items
    expect(sent[0]?.client_uuid).toBe('basket-uuid-1')
    expect(sent[1]?.client_uuid).toEqual(expect.any(String))
    const draftUuids = mocks.createOffline.mock.calls.map((call) => call[0].clientUuid)
    expect(draftUuids).toEqual(sent.map((item) => item.client_uuid))
    unmount()
  })

  it('非 PWA 裝置：連不上伺服器時不 fallback 寫本機，維持顯示錯誤', async () => {
    isPwaStandaloneRef.value = false
    mocks.createBatch.mockRejectedValueOnce(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountDietLog()
    await flushPromises()

    const ok = await state.createBatchLog({
      items: [{ food_item_id: 10, serving_count: 1, meal_type: 'breakfast' }],
    })

    expect(ok).toBe(false)
    expect(mocks.markServerUnavailable).not.toHaveBeenCalled()
    expect(mocks.createOffline).not.toHaveBeenCalled()
    unmount()
  })

  it('線上模式下籃內帶負數 food_item_id（本機未同步食物）時，會先解析成伺服器 id 再送出', async () => {
    const clientUuid = 'food-client-uuid-1'
    const localId = localIdFromClientUuid(clientUuid)
    const record: FoodCatalogMirrorRecord = {
      clientUuid,
      serverId: null,
      isPublic: true,
      creatorId: 1,
      parentId: null,
      imageUrl: null,
      syncStatus: 'pending_create',
      updatedAt: '2026-01-01T00:00:00Z',
      name: '手打食物',
      brand: null,
      vendors: [],
      categoryId: null,
      categoryName: null,
      caffeine: null,
      allergens: null,
      description: null,
      servingAmount: 1,
      servingUnit: '份',
      totalServings: 1,
      calories: 100,
      protein: 1,
      fat: 1,
      carbohydrates: 1,
      saturatedFat: null,
      transFat: null,
      sugar: null,
      fiber: null,
      sodium: null,
    }
    mocks.listOffline.mockResolvedValue([record])
    mocks.resolveFoodServerId.mockResolvedValue(88)
    const { state, unmount } = mountDietLog()
    await flushPromises()

    const ok = await state.createBatchLog({
      items: [{ food_item_id: localId, serving_count: 1, meal_type: 'breakfast' }],
    })

    expect(ok).toBe(true)
    expect(mocks.resolveFoodServerId).toHaveBeenCalledWith(clientUuid)
    expect(mocks.createBatch).toHaveBeenCalledWith({
      items: [
        {
          food_item_id: 88,
          serving_count: 1,
          meal_type: 'breakfast',
          client_uuid: expect.any(String),
        },
      ],
    })
    unmount()
  })

  it('線上模式下食物解析失敗（本機未同步食物一直推不上去）時，整批中止不呼叫 API', async () => {
    const clientUuid = 'food-client-uuid-2'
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
        updatedAt: '2026-01-01T00:00:00Z',
        name: '手打食物',
        brand: null,
        description: null,
        servingAmount: 1,
        servingUnit: '份',
        totalServings: 1,
        calories: 100,
        protein: 1,
        fat: 1,
        carbohydrates: 1,
        saturatedFat: null,
        transFat: null,
        sugar: null,
        fiber: null,
        sodium: null,
        vendors: [],
        categoryId: null,
        categoryName: null,
        caffeine: null,
        allergens: null,
      } satisfies FoodCatalogMirrorRecord,
    ])
    mocks.resolveFoodServerId.mockResolvedValue(null)
    const { state, unmount } = mountDietLog()
    await flushPromises()

    const ok = await state.createBatchLog({
      items: [{ food_item_id: localId, serving_count: 1, meal_type: 'breakfast' }],
    })

    expect(ok).toBe(false)
    expect(mocks.error).toHaveBeenCalledWith('找不到該食物，請重新挑選')
    expect(mocks.createBatch).not.toHaveBeenCalled()
    unmount()
  })

  it('補推未同步食物時連不上伺服器，降級存成本機草稿，不顯示找不到', async () => {
    const clientUuid = 'food-client-uuid-3'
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
        updatedAt: '2026-01-01T00:00:00Z',
        name: '手打食物',
        brand: null,
        vendors: [],
        categoryId: null,
        categoryName: null,
        caffeine: null,
        allergens: null,
        description: null,
        servingAmount: 1,
        servingUnit: '份',
        totalServings: 1,
        calories: 100,
        protein: 1,
        fat: 1,
        carbohydrates: 1,
        saturatedFat: null,
        transFat: null,
        sugar: null,
        fiber: null,
        sodium: null,
      } satisfies FoodCatalogMirrorRecord,
    ])
    mocks.shouldUseOnlinePath.value = true
    mocks.resolveFoodServerId.mockRejectedValue(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountDietLog()
    await flushPromises()

    const ok = await state.createBatchLog({
      items: [{ food_item_id: localId, serving_count: 1, meal_type: 'breakfast' }],
    })

    expect(ok).toBe(true)
    expect(mocks.error).not.toHaveBeenCalledWith('找不到該食物，請重新挑選')
    expect(mocks.createBatch).not.toHaveBeenCalled()
    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(1)
    expect(mocks.createOffline).toHaveBeenCalledWith(
      expect.objectContaining({ food: expect.objectContaining({ clientUuid }) }),
    )
    expect(mocks.warning).toHaveBeenCalledWith('目前連不上伺服器，已先存在本機，恢復連線後自動同步')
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

  it('Dashboard 回 result=false（業務失敗）時清空前一天資料並提示，不殘留舊內容', async () => {
    mocks.getDashboard
      .mockResolvedValueOnce({ result: true, data: createDashboard('2026-07-25') })
      .mockResolvedValueOnce({ result: false, message: '查無資料', data: null })
    const { state, unmount } = mountDietLog()
    await flushPromises()
    expect(state.dashboard.value?.target_date).toBe('2026-07-25')

    state.selectedDate.value = '2026-07-26'
    await flushPromises()

    expect(state.dashboard.value).toBeNull()
    expect(state.loading.value).toBe(false)
    expect(mocks.error).toHaveBeenCalledWith('查無資料')
    unmount()
  })

  it('PWA 線上模式（mirrorRecords 未訂閱為空）：update 因連不上伺服器降級時直接讀 Dexie，不報找不到', async () => {
    await offlineDb.dietLogMirror.clear()
    await offlineDb.dietLogMirror.put(mirrorRow({ clientUuid: 'c-20', serverId: 20 }))
    mocks.update.mockRejectedValueOnce(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountDietLog()
    await flushPromises()

    await state.updateLog(20, { serving_count: 3 })

    expect(mocks.error).not.toHaveBeenCalledWith('找不到該筆紀錄')
    expect(mocks.updateOffline).toHaveBeenCalledWith(
      'c-20',
      expect.objectContaining({ servingCount: 3 }),
    )
    unmount()
  })

  it('PWA 線上模式（mirrorRecords 未訂閱為空）：delete 因連不上伺服器降級時直接讀 Dexie 排入待同步刪除', async () => {
    await offlineDb.dietLogMirror.clear()
    await offlineDb.dietLogMirror.put(mirrorRow({ clientUuid: 'c-21', serverId: 21 }))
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
    const { state, unmount } = mountDietLog()
    await flushPromises()

    await state.deleteLog(21)

    expect(mocks.deleteOffline).toHaveBeenCalledWith('c-21')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })
})

/**
 * liveQuery 的初次 emit／後續更新是透過 Dexie 內部真正的非同步排程（不是單純 microtask），
 * 只靠 flushPromises() 偶爾攔不到，所以每輪額外讓出一個真正的 macrotask（setTimeout）再重試。
 * 用實際經過時間（而非固定重試次數）當終止條件：全量測試平行跑時每個 macrotask 實際耗時會
 * 隨機器負載拉長，固定次數在滿載時會太早放棄，改成 wall-clock deadline 才不受負載影響。
 * 比照 useWorkoutLog.spec.ts 的同名 helper。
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

function mirrorRow(overrides: Partial<DietLogMirrorRecord> = {}): DietLogMirrorRecord {
  return {
    clientUuid: 'log-1',
    serverId: null,
    recordAt: '2026-07-25T04:00:00Z',
    mealType: 'breakfast',
    servingCount: 1,
    foodServerId: 3,
    foodClientUuid: null,
    snapshotFoodName: '雞胸肉',
    snapshotBrand: null,
    snapshotUnit: '份',
    loggedCalories: 165,
    loggedProtein: 31,
    loggedFat: 3.6,
    loggedCarbs: 0,
    loggedSodium: 74,
    syncStatus: 'pending_create',
    ...overrides,
  }
}

function foodMirrorRow(overrides: Partial<FoodCatalogMirrorRecord> = {}): FoodCatalogMirrorRecord {
  return {
    clientUuid: 'food-1',
    serverId: 3,
    isPublic: true,
    creatorId: 1,
    parentId: null,
    imageUrl: null,
    syncStatus: 'synced',
    updatedAt: '2026-01-01T00:00:00Z',
    name: '雞胸肉',
    brand: null,
    vendors: [],
    categoryId: null,
    categoryName: null,
    caffeine: null,
    allergens: null,
    description: null,
    servingAmount: 100,
    servingUnit: 'g',
    totalServings: 1,
    calories: 100,
    protein: 10,
    fat: 5,
    carbohydrates: 2,
    saturatedFat: null,
    transFat: null,
    sugar: null,
    fiber: null,
    sodium: 50,
    ...overrides,
  }
}

function setupFoodLookupMocks(): void {
  mocks.listOfflineByServerIds.mockImplementation(async (serverIds: number[]) => {
    const records: FoodCatalogMirrorRecord[] = await mocks.listOffline()
    return records.filter(
      (record) => record.serverId != null && serverIds.includes(record.serverId),
    )
  })
  mocks.getFoodByClientUuid.mockImplementation(async (clientUuid: string) => {
    const records: FoodCatalogMirrorRecord[] = await mocks.listOffline()
    return records.find((record) => record.clientUuid === clientUuid)
  })
}

describe('useDietLog（本機優先分支：shouldUseLocalMirror = true）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    isPwaStandaloneRef.value = true
    await offlineDb.dietLogMirror.clear()
    await offlineDb.bodyMetricMirror.clear()
    await offlineDb.profileSnapshot.clear()
    mocks.shouldUseLocalMirror.value = true
    mocks.bodyMetricLocal.value = true
    mocks.shouldUseOnlinePath.value = false
    mocks.pendingCount.value = 0
    mocks.isSyncing.value = false
    mocks.listOffline.mockResolvedValue([])
    setupFoodLookupMocks()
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

  it('讀取：畫面反映本地鏡像＋體態快照，未設定 profile 時 fallback 20/30/50', async () => {
    await offlineDb.dietLogMirror.put(mirrorRow())
    await offlineDb.bodyMetricMirror.put({
      clientUuid: 'bm-1',
      serverId: 1,
      recordDate: '2026-07-20',
      weight: 70,
      height: 175,
      bodyFat: null,
      activityLevel: null,
      bmr: 1650,
      tdee: 2000,
      targetCalories: 2000,
      goalType: 'maintain',
      calorieOffset: 0,
      syncStatus: 'synced',
    })
    const { state, unmount } = mountDietLog()

    await waitUntil(
      () => state.dashboard.value !== null && state.dashboard.value.meal_groups.length > 0,
    )

    expect(state.dashboard.value?.target_date).toBe('2026-07-25')
    expect(state.dashboard.value?.meal_groups[0]?.logs[0]?.id).toBe(localIdFromClientUuid('log-1'))
    // protein_target = 2000*20/100/4 = 100g（fallback 比例）
    expect(state.dashboard.value?.nutrition_target_comparison?.protein.target).toBe(100)
    expect(state.loading.value).toBe(false)
    unmount()
  })

  it('體態快照排除待同步刪除的紀錄，改沿用前一筆', async () => {
    await offlineDb.dietLogMirror.put(mirrorRow())
    const bodyMetricBase = {
      weight: 70,
      height: 175,
      bodyFat: null,
      activityLevel: null,
      bmr: 1650,
      goalType: 'maintain' as const,
      calorieOffset: 0,
    }
    await offlineDb.bodyMetricMirror.bulkPut([
      {
        ...bodyMetricBase,
        clientUuid: 'bm-1',
        serverId: 1,
        recordDate: '2026-07-20',
        tdee: 2000,
        targetCalories: 2000,
        syncStatus: 'synced',
      },
      {
        ...bodyMetricBase,
        clientUuid: 'bm-deleted',
        serverId: 2,
        recordDate: '2026-07-24',
        tdee: 4000,
        targetCalories: 4000,
        syncStatus: 'pending_delete',
      },
    ])
    const { state, unmount } = mountDietLog()

    await waitUntil(
      () => state.dashboard.value !== null && state.dashboard.value.meal_groups.length > 0,
    )

    // 用的是 bm-1 的 2000 kcal：protein_target = 2000*20/100/4 = 100g
    expect(state.dashboard.value?.nutrition_target_comparison?.protein.target).toBe(100)
    unmount()
  })

  it('體態快照同日兩列時，伺服器那筆（serverId 非 null）勝出', async () => {
    await offlineDb.dietLogMirror.put(mirrorRow())
    const base = {
      weight: 70,
      height: 175,
      bodyFat: null,
      activityLevel: null,
      bmr: 1650,
      goalType: 'maintain' as const,
      calorieOffset: 0,
      recordDate: '2026-07-20',
    }
    await offlineDb.bodyMetricMirror.bulkPut([
      {
        ...base,
        clientUuid: 'bm-local',
        serverId: null,
        tdee: 4000,
        targetCalories: 4000,
        syncStatus: 'conflict',
      },
      {
        ...base,
        clientUuid: 'bm-server',
        serverId: 5,
        tdee: 2000,
        targetCalories: 2000,
        syncStatus: 'synced',
      },
    ])
    const { state, unmount } = mountDietLog()

    await waitUntil(
      () => state.dashboard.value !== null && state.dashboard.value.meal_groups.length > 0,
    )

    // 伺服器那筆 2000 kcal：protein_target = 100g（本地 4000 會是 200g）
    expect(state.dashboard.value?.nutrition_target_comparison?.protein.target).toBe(100)
    unmount()
  })

  it('DIET_LOG 本地但 BODY_METRIC 非本地：不讀本地體態鏡像，nutrition_target_comparison 為 null', async () => {
    mocks.bodyMetricLocal.value = false
    await offlineDb.dietLogMirror.put(mirrorRow())
    await offlineDb.bodyMetricMirror.put({
      clientUuid: 'bm-1',
      serverId: 1,
      recordDate: '2026-07-20',
      weight: 70,
      height: 175,
      bodyFat: null,
      activityLevel: null,
      bmr: 1650,
      tdee: 2000,
      targetCalories: 2000,
      goalType: 'maintain',
      calorieOffset: 0,
      syncStatus: 'synced',
    })
    const { state, unmount } = mountDietLog()

    await waitUntil(
      () => state.dashboard.value !== null && state.dashboard.value.meal_groups.length > 0,
    )

    expect(state.dashboard.value?.nutrition_target_comparison).toBeNull()
    unmount()
  })

  it('createBatchLog：未開啟同步時走 createOffline，food_item_id 解析為食物目錄快取', async () => {
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'food-1',
        serverId: 3,
        name: '雞胸肉',
        brand: null,
        description: null,
        servingAmount: 100,
        servingUnit: 'g',
        totalServings: 1,
        calories: 165,
        protein: 31,
        fat: 3.6,
        carbohydrates: 0,
        saturatedFat: null,
        transFat: null,
        sugar: null,
        fiber: null,
        sodium: 74,
        isPublic: true,
        creatorId: null,
        parentId: null,
        imageUrl: null,
        syncStatus: 'synced',
      },
    ])
    const { state, unmount } = mountDietLog()
    await flushPromises()

    const ok = await state.createBatchLog({
      items: [
        {
          food_item_id: 3,
          serving_count: 2,
          meal_type: 'lunch',
          record_at: '2026-07-25T04:00:00Z',
        },
      ],
    })

    expect(ok).toBe(true)
    expect(mocks.createOffline).toHaveBeenCalledWith(
      expect.objectContaining({
        recordAt: '2026-07-25T04:00:00Z',
        mealType: 'lunch',
        servingCount: 2,
        food: expect.objectContaining({ clientUuid: 'food-1', serverId: 3 }),
      }),
    )
    expect(mocks.createBatch).not.toHaveBeenCalled()
    unmount()
  })

  it('離線批次建立到一半失敗時，還原本次已存入的草稿並提示，不留下部分資料', async () => {
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'food-1',
        serverId: 3,
        name: '雞胸肉',
        brand: null,
        description: null,
        servingAmount: 100,
        servingUnit: 'g',
        totalServings: 1,
        calories: 165,
        protein: 31,
        fat: 3.6,
        carbohydrates: 0,
        saturatedFat: null,
        transFat: null,
        sugar: null,
        fiber: null,
        sodium: 74,
        isPublic: true,
        creatorId: null,
        parentId: null,
        imageUrl: null,
        syncStatus: 'synced',
      },
    ])
    mocks.createOffline
      .mockResolvedValueOnce('draft-1')
      .mockRejectedValueOnce(new Error('QuotaExceededError'))
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { state, unmount } = mountDietLog()
    await flushPromises()

    const ok = await state.createBatchLog({
      items: [
        { food_item_id: 3, serving_count: 1, meal_type: 'breakfast' },
        { food_item_id: 3, serving_count: 2, meal_type: 'breakfast' },
      ],
    })

    expect(ok).toBe(false)
    expect(mocks.deleteOffline).toHaveBeenCalledWith('draft-1')
    expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining('離線儲存失敗'))
    expect(mocks.success).not.toHaveBeenCalled()
    warnSpy.mockRestore()
    unmount()
  })

  it('createBatchLog：任一食物解析失敗時整批放棄，不建立任何一筆', async () => {
    mocks.listOffline.mockResolvedValue([])
    const { state, unmount } = mountDietLog()
    await flushPromises()

    const ok = await state.createBatchLog({
      items: [{ food_item_id: 999, serving_count: 1, meal_type: 'breakfast' }],
    })

    expect(ok).toBe(false)
    expect(mocks.createOffline).not.toHaveBeenCalled()
    unmount()
  })

  it('找不到食物列（食物已刪除）時離線改份數，依比例縮放營養快照而不是保留舊值', async () => {
    mocks.shouldUseOnlinePath.value = true
    mocks.listOffline.mockResolvedValue([]) // 目錄裡已沒有這個食物
    await offlineDb.dietLogMirror.put(mirrorRow({ foodServerId: null, foodClientUuid: null }))
    const { state, unmount } = mountDietLog()
    await waitUntil(
      () => state.dashboard.value !== null && state.dashboard.value.meal_groups.length > 0,
    )
    const id = state.dashboard.value!.meal_groups[0]!.logs[0]!.id

    await state.updateLog(id, { serving_count: 2 })

    expect(mocks.updateOffline).toHaveBeenCalledWith(
      'log-1',
      expect.objectContaining({
        servingCount: 2,
        loggedCalories: 330,
        loggedProtein: 62,
        loggedFat: 7.2,
        loggedCarbs: 0,
        loggedSodium: 148,
      }),
    )
    unmount()
  })

  it('updateLog／deleteLog：從沒推送過的紀錄（負數 id）改走本機，不管 shouldUseOnlinePath', async () => {
    mocks.shouldUseOnlinePath.value = true // 就算「已同步」條件成立，never-synced 一樣走本機
    await offlineDb.dietLogMirror.put(mirrorRow())
    const { state, unmount } = mountDietLog()
    await waitUntil(
      () => state.dashboard.value !== null && state.dashboard.value.meal_groups.length > 0,
    )
    const id = state.dashboard.value!.meal_groups[0]!.logs[0]!.id

    await state.updateLog(id, { serving_count: 2 })
    expect(mocks.updateOffline).toHaveBeenCalledWith(
      'log-1',
      expect.objectContaining({ servingCount: 2 }),
    )
    expect(mocks.update).not.toHaveBeenCalled()

    await state.deleteLog(id)
    expect(mocks.deleteOffline).toHaveBeenCalledWith('log-1')
    expect(mocks.delete).not.toHaveBeenCalled()
    unmount()
  })

  it('updateLog 即使食物鏡像仍在，也以既有快照比例縮放而非用食物目前營養素重算（對齊後端）', async () => {
    const serverFood = foodMirrorRow({
      clientUuid: 'food-server',
      serverId: 7,
      calories: 200,
      protein: 20,
    })
    const localFood = foodMirrorRow({
      clientUuid: 'food-local',
      serverId: null,
      calories: 100,
      protein: 10,
    })
    mocks.listOfflineByServerIds.mockResolvedValue([serverFood])
    mocks.getFoodByClientUuid.mockResolvedValue(localFood)
    await offlineDb.dietLogMirror.bulkPut([
      mirrorRow({
        clientUuid: 'log-server-food',
        serverId: 10,
        foodServerId: 7,
        foodClientUuid: null,
        loggedCalories: 150,
        loggedProtein: 15,
      }),
      mirrorRow({
        clientUuid: 'log-local-food',
        serverId: 11,
        foodServerId: null,
        foodClientUuid: 'food-local',
        loggedCalories: 150,
        loggedProtein: 15,
      }),
    ])
    const { state, unmount } = mountDietLog()
    await waitUntil(
      () => state.dashboard.value !== null && state.dashboard.value.meal_groups.length > 0,
    )

    await state.updateLog(10, { serving_count: 2 })
    await state.updateLog(11, { serving_count: 3 })

    // 食物目前是 200／100 kcal，但紀錄快照是 150 kcal：結果必須是快照 ×2、×3
    expect(mocks.updateOffline).toHaveBeenNthCalledWith(
      1,
      'log-server-food',
      expect.objectContaining({ servingCount: 2, loggedCalories: 300, loggedProtein: 30 }),
    )
    expect(mocks.updateOffline).toHaveBeenNthCalledWith(
      2,
      'log-local-food',
      expect.objectContaining({ servingCount: 3, loggedCalories: 450, loggedProtein: 45 }),
    )
    unmount()
  })

  it('updateLog 舊份數為 0 無法縮放快照時，退回以食物目前營養素計算', async () => {
    mocks.listOfflineByServerIds.mockResolvedValue([
      foodMirrorRow({ serverId: 3, calories: 200, protein: 20 }),
    ])
    await offlineDb.dietLogMirror.put(
      mirrorRow({ clientUuid: 'log-zero', serverId: 12, servingCount: 0 }),
    )
    const { state, unmount } = mountDietLog()
    await waitUntil(
      () => state.dashboard.value !== null && state.dashboard.value.meal_groups.length > 0,
    )

    await state.updateLog(12, { serving_count: 2 })

    expect(mocks.updateOffline).toHaveBeenCalledWith(
      'log-zero',
      expect.objectContaining({ servingCount: 2, loggedCalories: 400, loggedProtein: 40 }),
    )
    unmount()
  })

  it('shouldUseLocalMirror 與 shouldUseOnlinePath 同時為 true：線上直送成功後直接把 API 回應寫入本機鏡像，不打 /sync', async () => {
    // PWA 安裝＋同步開啟＋有網路的最常見狀態：讀走本機鏡像，寫卻直送 API，兩者互相獨立。
    mocks.shouldUseOnlinePath.value = true
    const createdItem: DietLogItem = {
      id: 20,
      client_uuid: 'server-created-1',
      food_item_id: 3,
      record_at: '2026-07-25T04:00:00Z',
      meal_type: 'breakfast',
      meal_type_label: '早餐',
      serving_count: 1,
      snapshot_food_name: '雞胸肉',
      snapshot_brand: null,
      snapshot_unit: '份',
      logged_calories: 165,
      logged_protein: 31,
      logged_fat: 3.6,
      logged_carbs: 0,
      logged_sodium: 74,
      display_title: '雞胸肉',
      updated_at: '2026-07-25T04:00:00Z',
    }
    const updatedItem: DietLogItem = {
      ...createdItem,
      id: 10,
      client_uuid: 'c-10',
      serving_count: 2,
    }
    mocks.createBatch.mockResolvedValue({ result: true, data: [createdItem] })
    mocks.update.mockResolvedValue({ result: true, data: updatedItem })
    mocks.delete.mockResolvedValue({ result: true, data: undefined })
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'food-1',
        serverId: 3,
        name: '雞胸肉',
        brand: null,
        description: null,
        servingAmount: 100,
        servingUnit: 'g',
        totalServings: 1,
        calories: 165,
        protein: 31,
        fat: 3.6,
        carbohydrates: 0,
        saturatedFat: null,
        transFat: null,
        sugar: null,
        fiber: null,
        sodium: 74,
        isPublic: true,
        creatorId: null,
        parentId: null,
        imageUrl: null,
        syncStatus: 'synced',
      },
    ])
    await offlineDb.dietLogMirror.put(mirrorRow({ clientUuid: 'c-10', serverId: 10 }))
    const { state, unmount } = mountDietLog()
    await waitUntil(
      () => state.dashboard.value !== null && state.dashboard.value.meal_groups.length > 0,
    )

    await state.createBatchLog({
      items: [{ food_item_id: 3, serving_count: 1, meal_type: 'breakfast' }],
    })
    expect(mocks.createBatch).toHaveBeenCalled()
    expect(mocks.syncNow).not.toHaveBeenCalled()
    const createdRow = await offlineDb.dietLogMirror.get('server-created-1')
    expect(createdRow?.syncStatus).toBe('synced')
    expect(createdRow?.servingCount).toBe(1)

    await state.updateLog(10, { serving_count: 2 })
    expect(mocks.update).toHaveBeenCalled()
    expect(mocks.syncNow).not.toHaveBeenCalled()
    const updatedRow = await offlineDb.dietLogMirror.get('c-10')
    expect(updatedRow?.servingCount).toBe(2)

    await state.deleteLog(10)
    expect(mocks.delete).toHaveBeenCalled()
    expect(mocks.syncNow).not.toHaveBeenCalled()
    expect(await offlineDb.dietLogMirror.get('c-10')).toBeUndefined()

    unmount()
  })

  it('伺服器已建立成功但本機鏡像寫入失敗：仍回傳 true，不報「新增失敗」，改提示稍後同步', async () => {
    mocks.shouldUseOnlinePath.value = true
    const createdItem: DietLogItem = {
      id: 20,
      client_uuid: 'server-created-1',
      food_item_id: 3,
      record_at: '2026-07-25T04:00:00Z',
      meal_type: 'breakfast',
      meal_type_label: '早餐',
      serving_count: 1,
      snapshot_food_name: '雞胸肉',
      snapshot_brand: null,
      snapshot_unit: '份',
      logged_calories: 165,
      logged_protein: 31,
      logged_fat: 3.6,
      logged_carbs: 0,
      logged_sodium: 74,
      display_title: '雞胸肉',
      updated_at: '2026-07-25T04:00:00Z',
    }
    mocks.createBatch.mockResolvedValue({ result: true, data: [createdItem] })
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'food-1',
        serverId: 3,
        name: '雞胸肉',
        brand: null,
        description: null,
        servingAmount: 100,
        servingUnit: 'g',
        totalServings: 1,
        calories: 165,
        protein: 31,
        fat: 3.6,
        carbohydrates: 0,
        saturatedFat: null,
        transFat: null,
        sugar: null,
        fiber: null,
        sodium: 74,
        isPublic: true,
        creatorId: null,
        parentId: null,
        imageUrl: null,
        syncStatus: 'synced',
      },
    ])
    const { state, unmount } = mountDietLog()
    await flushPromises()
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const putSpy = vi
      .spyOn(offlineDb.dietLogMirror, 'put')
      .mockRejectedValueOnce(new Error('QuotaExceededError'))

    const ok = await state.createBatchLog({
      items: [{ food_item_id: 3, serving_count: 1, meal_type: 'breakfast' }],
    })

    expect(ok).toBe(true)
    expect(mocks.createBatch).toHaveBeenCalledTimes(1)
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('本機'))
    expect(warnSpy).toHaveBeenCalled()
    putSpy.mockRestore()
    warnSpy.mockRestore()
    unmount()
  })

  it('updateLog：線上直送因連不上伺服器失敗時，降級改寫本機鏡像那一列並標記伺服器不可用', async () => {
    mocks.shouldUseOnlinePath.value = true
    mocks.update.mockRejectedValueOnce(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    await offlineDb.dietLogMirror.put(mirrorRow({ clientUuid: 'c-10', serverId: 10 }))
    const { state, unmount } = mountDietLog()
    await waitUntil(
      () => state.dashboard.value !== null && state.dashboard.value.meal_groups.length > 0,
    )

    await state.updateLog(10, { serving_count: 2 })

    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(1)
    expect(mocks.warning).toHaveBeenCalledWith('目前連不上伺服器，已先存在本機，恢復連線後自動同步')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    expect(mocks.updateOffline).toHaveBeenCalledWith(
      'c-10',
      expect.objectContaining({ servingCount: 2 }),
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
    await offlineDb.dietLogMirror.put(mirrorRow({ clientUuid: 'c-10', serverId: 10 }))
    const { state, unmount } = mountDietLog()
    await waitUntil(
      () => state.dashboard.value !== null && state.dashboard.value.meal_groups.length > 0,
    )

    await state.deleteLog(10)

    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(1)
    expect(mocks.deleteOffline).toHaveBeenCalledWith('c-10')
    expect(mocks.warning).toHaveBeenCalledWith('目前連不上伺服器，已排入待同步刪除')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('回傳 useDietLogSync 的 pendingCount／isSyncing／syncNow，供畫面顯示待同步狀態', async () => {
    mocks.pendingCount.value = 3
    mocks.isSyncing.value = true
    await offlineDb.dietLogMirror.clear()
    const { state, unmount } = mountDietLog()
    await waitUntil(() => state.dashboard.value !== null)

    expect(state.pendingCount.value).toBe(3)
    expect(state.isSyncing.value).toBe(true)

    await state.syncNow()
    expect(mocks.syncNow).toHaveBeenCalledTimes(1)
    unmount()
  })
})
