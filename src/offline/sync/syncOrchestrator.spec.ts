import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { SystemModuleCode } from '@/core/types'
import { offlineDb } from '@/offline/storage/db'
import { checkAndSyncAllModules, registerModuleSync } from '@/offline/sync/syncOrchestrator'
import type { SyncStatusResponse } from '@/offline/sync/syncStatusApi'

const mocks = vi.hoisted(() => ({
  getStatus: vi.fn(),
  isLoggedIn: true,
  isServerAvailable: true,
  isPwaStandalone: true,
  isSyncEnabled: vi.fn((module: SystemModuleCode) => module !== undefined),
  syncBodyMetric: vi.fn(),
  syncDietLog: vi.fn(),
  syncExerciseCatalog: vi.fn(),
  syncFoodCatalog: vi.fn(),
  refreshFoodReference: vi.fn(async (): Promise<void> => undefined),
  syncWorkoutLog: vi.fn(),
  syncFinanceAccount: vi.fn(),
  syncFinanceCategory: vi.fn(),
  syncFinanceBudget: vi.fn(),
  syncFinanceGoal: vi.fn(),
  syncFinanceTransaction: vi.fn(),
  ensureFinanceCategoryLinksRepaired: vi.fn(),
  listPending: vi.fn(async (): Promise<unknown[]> => []),
  runFullResync: vi.fn(async () => undefined),
  pushBodyMetric: vi.fn(),
  pushDietLog: vi.fn(),
  pushExerciseCatalog: vi.fn(),
  pushFoodCatalog: vi.fn(),
  pushWorkoutLog: vi.fn(),
  pushFinanceAccount: vi.fn(),
  pushFinanceCategory: vi.fn(),
  pushFinanceBudget: vi.fn(),
  pushFinanceGoal: vi.fn(),
  pushFinanceTransaction: vi.fn(),
  markServerAvailable: vi.fn(),
  markServerUnavailable: vi.fn(),
  hasModule: vi.fn<(module: SystemModuleCode) => boolean>(() => true),
}))

vi.mock('@/offline/sync/syncStatusApi', () => ({
  syncStatusAPI: { getStatus: mocks.getStatus },
}))
vi.mock('@/core/device/useIsPwaStandalone', () => ({
  isPwaStandaloneNow: () => mocks.isPwaStandalone,
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    isLoggedIn: mocks.isLoggedIn,
    hasModule: (module: SystemModuleCode) => mocks.hasModule(module),
  }),
}))
vi.mock('@/stores/syncSettings', () => ({
  useSyncSettingsStore: () => ({ isSyncEnabled: mocks.isSyncEnabled }),
}))
vi.mock('@/stores/serverAvailability', () => ({
  useServerAvailabilityStore: () => ({
    get isServerAvailable() {
      return mocks.isServerAvailable
    },
    markServerAvailable: mocks.markServerAvailable,
    markServerUnavailable: mocks.markServerUnavailable,
  }),
}))
function statusResponse(overrides: Partial<SyncStatusResponse> = {}) {
  return { result: true, data: { modules: [], ...overrides } }
}

/**
 * syncOrchestrator.ts 不再直接 import 任何 feature（見架構檢視文件候選 A），改由各 feature 的
 * offline/registerSync.ts 呼叫 registerModuleSync() 註冊。這裡直接呼叫 registerModuleSync()
 * 灌入跟各 registerSync.ts 相同形狀的 entry，取代原本 mock `@/features/**` import 路徑的作法——
 * 測的是 syncOrchestrator 自己的比對/gating 邏輯，不需要真的載入 feature 模組。
 */
function registerAllModulesForTest(): void {
  registerModuleSync(SystemModuleCode.BODY_METRIC, {
    subs: [
      {
        metaKey: 'bodyMetric',
        syncFromServer: mocks.syncBodyMetric,
        listPending: mocks.listPending,
        runFullResync: mocks.runFullResync,
      },
    ],
    pushPending: mocks.pushBodyMetric,
    requiresPwaStandalone: true,
  })
  registerModuleSync(SystemModuleCode.FOOD_LIB, {
    subs: [
      {
        metaKey: 'foodCatalog',
        syncFromServer: mocks.syncFoodCatalog,
        listPending: mocks.listPending,
        runFullResync: mocks.runFullResync,
      },
    ],
    pushPending: mocks.pushFoodCatalog,
    refreshReference: mocks.refreshFoodReference,
    requiresPwaStandalone: true,
  })
  registerModuleSync(SystemModuleCode.EXERCISE_LIB, {
    subs: [
      {
        metaKey: 'exerciseCatalog',
        syncFromServer: mocks.syncExerciseCatalog,
        listPending: mocks.listPending,
        runFullResync: mocks.runFullResync,
      },
    ],
    pushPending: mocks.pushExerciseCatalog,
    requiresPwaStandalone: true,
  })
  registerModuleSync(SystemModuleCode.DIET_LOG, {
    subs: [
      {
        metaKey: 'dietLog',
        syncFromServer: mocks.syncDietLog,
        listPending: mocks.listPending,
        runFullResync: mocks.runFullResync,
      },
    ],
    pushPending: mocks.pushDietLog,
    requiresPwaStandalone: true,
  })
  registerModuleSync(SystemModuleCode.WORKOUT_LOG, {
    subs: [
      {
        metaKey: 'workoutLog',
        syncFromServer: mocks.syncWorkoutLog,
        listPending: mocks.listPending,
        runFullResync: mocks.runFullResync,
      },
    ],
    pushPending: mocks.pushWorkoutLog,
    requiresPwaStandalone: true,
  })
  registerModuleSync(SystemModuleCode.FINANCE, {
    subs: [
      {
        metaKey: 'financeAccount',
        subResourceKey: 'account',
        syncFromServer: mocks.syncFinanceAccount,
        listPending: mocks.listPending,
        runFullResync: mocks.runFullResync,
      },
      {
        metaKey: 'financeCategory',
        subResourceKey: 'category',
        syncFromServer: mocks.syncFinanceCategory,
        listPending: mocks.listPending,
        runFullResync: mocks.runFullResync,
      },
      {
        metaKey: 'financeBudget',
        subResourceKey: 'budget',
        syncFromServer: mocks.syncFinanceBudget,
        listPending: mocks.listPending,
        runFullResync: mocks.runFullResync,
      },
      {
        metaKey: 'financeGoal',
        subResourceKey: 'goal',
        syncFromServer: mocks.syncFinanceGoal,
        listPending: mocks.listPending,
        runFullResync: mocks.runFullResync,
      },
      {
        metaKey: 'financeTransaction',
        subResourceKey: 'transaction',
        syncFromServer: mocks.syncFinanceTransaction,
        listPending: mocks.listPending,
        runFullResync: mocks.runFullResync,
      },
    ],
    // 比照 finance/offline/pushQueue.ts::pushAllPendingFinance：依序推送，任一 networkDown
    // 就 short-circuit，不繼續推送其餘子項目；各資源 undelivered 累加後一併回傳。
    pushPending: async () => {
      const pushers = [
        mocks.pushFinanceAccount,
        mocks.pushFinanceCategory,
        mocks.pushFinanceBudget,
        mocks.pushFinanceGoal,
        mocks.pushFinanceTransaction,
      ]
      let undelivered = 0
      for (const push of pushers) {
        const result = await push()
        undelivered += result.undelivered ?? 0
        if (result.networkDown) return { networkDown: true, undelivered }
      }
      return { networkDown: false, undelivered }
    },
    ensureRepaired: mocks.ensureFinanceCategoryLinksRepaired,
    requiresPwaStandalone: true,
  })
}
registerAllModulesForTest()

/** 這個 spec 檔的所有 metaKey；舊裝置補漏標記格式見 pullSyncCursor.ts::repairMarkerKey。 */
const ALL_META_KEYS = [
  'bodyMetric',
  'foodCatalog',
  'exerciseCatalog',
  'dietLog',
  'workoutLog',
  'financeAccount',
  'financeCategory',
  'financeBudget',
  'financeGoal',
  'financeTransaction',
]

/** 預設把全部子資源標記成「已完成過一次補漏」，模擬已migrate過的裝置——本檔案既有的測試
 *  驗證的是拆分前就有的一般增量同步比對邏輯，不應該被新增的補漏機制打斷；只有下面專門測
 *  補漏的案例才會排除特定 metaKey，模擬「這個子資源還沒補漏過」的舊裝置。 */
async function markAllReposRepaired(exclude: string[] = []): Promise<void> {
  const now = new Date().toISOString()
  await offlineDb.syncMeta.bulkPut(
    ALL_META_KEYS.filter((key) => !exclude.includes(key)).map((key) => ({
      module: `${key}::pullSyncRepairV1`,
      lastSyncedAt: now,
    })),
  )
  // exclude 的 metaKey 可能已在先前呼叫（例如 beforeEach 的預設呼叫）中被標記過，這裡要真的
  // 刪掉，模擬「這個子資源還沒補漏過」的舊裝置，而不只是不重複寫入。
  await offlineDb.syncMeta.bulkDelete(exclude.map((key) => `${key}::pullSyncRepairV1`))
}

describe('checkAndSyncAllModules', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.isLoggedIn = true
    mocks.isServerAvailable = true
    mocks.isPwaStandalone = true
    mocks.isSyncEnabled.mockReturnValue(true)
    mocks.hasModule.mockReturnValue(true)
    mocks.listPending.mockResolvedValue([])
    mocks.runFullResync.mockResolvedValue(undefined)
    mocks.pushBodyMetric.mockResolvedValue({ networkDown: false })
    mocks.pushDietLog.mockResolvedValue({ networkDown: false })
    mocks.pushExerciseCatalog.mockResolvedValue(undefined)
    mocks.pushFoodCatalog.mockResolvedValue(undefined)
    mocks.pushWorkoutLog.mockResolvedValue({ networkDown: false })
    mocks.pushFinanceAccount.mockResolvedValue({ networkDown: false })
    mocks.pushFinanceCategory.mockResolvedValue({ networkDown: false })
    mocks.pushFinanceBudget.mockResolvedValue({ networkDown: false })
    mocks.pushFinanceGoal.mockResolvedValue({ networkDown: false })
    mocks.pushFinanceTransaction.mockResolvedValue({ networkDown: false })
    mocks.ensureFinanceCategoryLinksRepaired.mockResolvedValue(undefined)
    await offlineDb.syncMeta.clear()
    await markAllReposRepaired()
  })

  it('未登入時不打 checkpoint API，也不呼叫任何模組同步', async () => {
    mocks.isLoggedIn = false

    await checkAndSyncAllModules()

    expect(mocks.getStatus).not.toHaveBeenCalled()
    expect(mocks.syncBodyMetric).not.toHaveBeenCalled()
  })

  it('latest_updated_at 為 null（伺服器端尚無資料）時跳過該模組', async () => {
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [{ module: SystemModuleCode.DIET_LOG, latest_updated_at: null }],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.syncDietLog).not.toHaveBeenCalled()
  })

  it('checkpoint API 因伺服器連不上失敗時標記伺服器不可用（讓 recovery timer 啟動），並回報 unreachable', async () => {
    mocks.getStatus.mockRejectedValueOnce(
      new AppError({ message: '服務不可用', code: 'SYS_UNAVAILABLE', status: 503, handled: true }),
    )

    await expect(checkAndSyncAllModules()).resolves.toMatchObject({ status: 'unreachable' })

    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(1)
  })

  it('checkpoint API 的其他錯誤（例如 401）不標記伺服器不可用', async () => {
    mocks.getStatus.mockRejectedValueOnce(
      new AppError({ message: '未授權', code: 'AUTH_FAILED', status: 401, handled: true }),
    )

    await expect(checkAndSyncAllModules()).rejects.toBeDefined()

    expect(mocks.markServerUnavailable).not.toHaveBeenCalled()
  })

  it('某模組推送回報 networkDown 時標記伺服器不可用、跳過該模組注定失敗的 pull，其餘模組照常', async () => {
    mocks.pushDietLog.mockResolvedValueOnce({ networkDown: true })
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [
          { module: SystemModuleCode.DIET_LOG, latest_updated_at: '2026-07-30T00:00:00Z' },
          { module: SystemModuleCode.WORKOUT_LOG, latest_updated_at: '2026-07-30T00:00:00Z' },
        ],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(1)
    expect(mocks.syncDietLog).not.toHaveBeenCalled()
    expect(mocks.pushWorkoutLog).toHaveBeenCalledTimes(1)
  })

  it('checkpoint 成功後某模組 pull 因伺服器連不上失敗時標記伺服器不可用；一般錯誤不標記', async () => {
    mocks.syncDietLog.mockRejectedValueOnce(
      new AppError({ message: '服務不可用', code: 'SYS_UNAVAILABLE', status: 503, handled: true }),
    )
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [{ module: SystemModuleCode.DIET_LOG, latest_updated_at: '2026-07-30T00:00:00Z' }],
      }),
    )

    await checkAndSyncAllModules()
    expect(mocks.markServerUnavailable).toHaveBeenCalledTimes(1)

    mocks.markServerUnavailable.mockClear()
    mocks.syncDietLog.mockRejectedValueOnce(new Error('parse error'))
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [{ module: SystemModuleCode.DIET_LOG, latest_updated_at: '2026-07-31T00:00:00Z' }],
      }),
    )
    await checkAndSyncAllModules()
    expect(mocks.markServerUnavailable).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('目前沒有模組權限（撤權後）的模組不推送也不拉取，本機草稿保留', async () => {
    mocks.hasModule.mockImplementation((module) => module !== SystemModuleCode.DIET_LOG)
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [
          { module: SystemModuleCode.DIET_LOG, latest_updated_at: '2026-07-30T00:00:00Z' },
          { module: SystemModuleCode.WORKOUT_LOG, latest_updated_at: '2026-07-30T00:00:00Z' },
        ],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.pushDietLog).not.toHaveBeenCalled()
    expect(mocks.syncDietLog).not.toHaveBeenCalled()
    expect(mocks.pushWorkoutLog).toHaveBeenCalledTimes(1)
  })

  it('checkpoint API 打得通就標記伺服器可用，不管 result 是什麼', async () => {
    mocks.getStatus.mockResolvedValueOnce(statusResponse({ modules: [] }))

    await checkAndSyncAllModules()

    expect(mocks.markServerAvailable).toHaveBeenCalledTimes(1)
  })

  it('本機尚無游標且伺服器端有資料：呼叫對應模組的 syncFromServer', async () => {
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [
          { module: SystemModuleCode.BODY_METRIC, latest_updated_at: '2026-07-30T00:00:00Z' },
        ],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.syncBodyMetric).toHaveBeenCalledTimes(1)
  })

  it('本機游標已追上伺服器端最新時間：不重複呼叫同步', async () => {
    await offlineDb.syncMeta.put({ module: 'workoutLog', lastSyncedAt: '2026-07-30T00:00:00Z' })
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [
          { module: SystemModuleCode.WORKOUT_LOG, latest_updated_at: '2026-07-30T00:00:00Z' },
        ],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.syncWorkoutLog).not.toHaveBeenCalled()
  })

  it('即使不需要 pull（游標已追上，甚至伺服器端尚無資料），只要開啟同步就無條件推送本機待送出草稿', async () => {
    await offlineDb.syncMeta.put({ module: 'workoutLog', lastSyncedAt: '2026-07-30T00:00:00Z' })
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [
          { module: SystemModuleCode.WORKOUT_LOG, latest_updated_at: '2026-07-30T00:00:00Z' },
          { module: SystemModuleCode.DIET_LOG, latest_updated_at: null },
        ],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.pushWorkoutLog).toHaveBeenCalledTimes(1)
    expect(mocks.syncWorkoutLog).not.toHaveBeenCalled()
    expect(mocks.pushDietLog).toHaveBeenCalledTimes(1)
    expect(mocks.syncDietLog).not.toHaveBeenCalled()
  })

  it('push 遇到未預期錯誤不會擋住 pull，且會被靜默捕捉', async () => {
    mocks.pushDietLog.mockRejectedValueOnce(new Error('push failed'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [{ module: SystemModuleCode.DIET_LOG, latest_updated_at: '2026-07-30T00:00:00Z' }],
      }),
    )

    await expect(checkAndSyncAllModules()).resolves.toMatchObject({ status: 'ok' })

    expect(warn).toHaveBeenCalled()
    expect(mocks.syncDietLog).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('本機游標落後於伺服器端最新時間：呼叫同步追上', async () => {
    await offlineDb.syncMeta.put({ module: 'foodCatalog', lastSyncedAt: '2026-07-25T00:00:00Z' })
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [{ module: SystemModuleCode.FOOD_LIB, latest_updated_at: '2026-07-30T00:00:00Z' }],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.syncFoodCatalog).toHaveBeenCalledTimes(1)
  })

  it('模組有參考清單（食物廠商／分類）：不論游標是否落後，每次同步檢查都整份重抓', async () => {
    await offlineDb.syncMeta.put({ module: 'foodCatalog', lastSyncedAt: '2026-07-30T00:00:00Z' })
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [{ module: SystemModuleCode.FOOD_LIB, latest_updated_at: '2026-07-30T00:00:00Z' }],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.syncFoodCatalog).not.toHaveBeenCalled()
    expect(mocks.refreshFoodReference).toHaveBeenCalledTimes(1)
  })

  it('參考清單更新失敗只記錄，不影響食物同步與其他模組', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await offlineDb.syncMeta.put({ module: 'foodCatalog', lastSyncedAt: '2026-07-25T00:00:00Z' })
    mocks.refreshFoodReference.mockRejectedValueOnce(new Error('boom'))
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [{ module: SystemModuleCode.FOOD_LIB, latest_updated_at: '2026-07-30T00:00:00Z' }],
      }),
    )

    await expect(checkAndSyncAllModules()).resolves.toMatchObject({ status: 'ok' })

    expect(mocks.syncFoodCatalog).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  it('非 PWA standalone 裝置：連 checkpoint API 都不打，所有模組的背景同步整批跳過（不寫入本地 Dexie），本機儲存只有 PWA 才合理擁有', async () => {
    mocks.isPwaStandalone = false

    await checkAndSyncAllModules()

    // MODULE_SYNC_TABLE 目前六個模組全部都是 requiresPwaStandalone: true，非 PWA 裝置打 checkpoint
    // 也不會有任何模組真的動作，直接連這支 API 都不打，避免白費一次網路請求。
    expect(mocks.getStatus).not.toHaveBeenCalled()
    expect(mocks.pushFoodCatalog).not.toHaveBeenCalled()
    expect(mocks.syncFoodCatalog).not.toHaveBeenCalled()
    expect(mocks.pushExerciseCatalog).not.toHaveBeenCalled()
    expect(mocks.syncExerciseCatalog).not.toHaveBeenCalled()
    expect(mocks.pushBodyMetric).not.toHaveBeenCalled()
    expect(mocks.syncBodyMetric).not.toHaveBeenCalled()
    expect(mocks.pushDietLog).not.toHaveBeenCalled()
    expect(mocks.syncDietLog).not.toHaveBeenCalled()
    expect(mocks.pushWorkoutLog).not.toHaveBeenCalled()
    expect(mocks.syncWorkoutLog).not.toHaveBeenCalled()
    expect(mocks.pushFinanceAccount).not.toHaveBeenCalled()
    expect(mocks.syncFinanceAccount).not.toHaveBeenCalled()
    expect(mocks.ensureFinanceCategoryLinksRepaired).not.toHaveBeenCalled()
  })

  describe('非 PWA 分頁的 availability 恢復（C-01）', () => {
    beforeEach(() => {
      mocks.isPwaStandalone = false
    })

    it('伺服器已被標成不可用且探測成功：標回可用，仍不跑任何模組同步', async () => {
      mocks.isServerAvailable = false
      mocks.getStatus.mockResolvedValue(statusResponse())

      const result = await checkAndSyncAllModules()

      expect(mocks.getStatus).toHaveBeenCalledTimes(1)
      expect(mocks.markServerAvailable).toHaveBeenCalledTimes(1)
      expect(mocks.pushDietLog).not.toHaveBeenCalled()
      expect(result.status).toBe('skipped')
    })

    it('探測仍連不上伺服器：維持不可用並回報 unreachable', async () => {
      mocks.isServerAvailable = false
      mocks.getStatus.mockRejectedValue(
        new AppError({ message: '連不上', code: 'UNKNOWN', status: 0, handled: true }),
      )

      const result = await checkAndSyncAllModules()

      expect(mocks.markServerAvailable).not.toHaveBeenCalled()
      expect(result.status).toBe('unreachable')
    })

    it('伺服器可用時不打任何探測請求', async () => {
      await checkAndSyncAllModules()

      expect(mocks.getStatus).not.toHaveBeenCalled()
      expect(mocks.markServerAvailable).not.toHaveBeenCalled()
    })
  })

  it('使用者關閉該模組同步開關時不呼叫，即使伺服器端有更新', async () => {
    mocks.isSyncEnabled.mockImplementation(
      (module: SystemModuleCode) => module !== SystemModuleCode.EXERCISE_LIB,
    )
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [
          { module: SystemModuleCode.EXERCISE_LIB, latest_updated_at: '2026-07-30T00:00:00Z' },
        ],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.syncExerciseCatalog).not.toHaveBeenCalled()
  })

  function financeSubItems(overrides: Partial<Record<string, string | null>> = {}) {
    const base = {
      account: '2026-07-30T00:00:00Z',
      category: '2026-07-30T00:00:00Z',
      budget: '2026-07-30T00:00:00Z',
      goal: '2026-07-30T00:00:00Z',
      transaction: '2026-07-30T00:00:00Z',
      ...overrides,
    }
    return Object.entries(base).map(([key, latest_updated_at]) => ({ key, latest_updated_at }))
  }

  it('FINANCE：本機五個子項目都尚無游標時，依序推送並各自獨立 pull 全部 5 個子項目', async () => {
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [
          {
            module: SystemModuleCode.FINANCE,
            latest_updated_at: '2026-07-30T00:00:00Z',
            sub_items: financeSubItems(),
          },
        ],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.pushFinanceAccount).toHaveBeenCalledTimes(1)
    expect(mocks.pushFinanceCategory).toHaveBeenCalledTimes(1)
    expect(mocks.pushFinanceBudget).toHaveBeenCalledTimes(1)
    expect(mocks.pushFinanceGoal).toHaveBeenCalledTimes(1)
    expect(mocks.pushFinanceTransaction).toHaveBeenCalledTimes(1)
    expect(mocks.syncFinanceAccount).toHaveBeenCalledTimes(1)
    expect(mocks.syncFinanceCategory).toHaveBeenCalledTimes(1)
    expect(mocks.syncFinanceBudget).toHaveBeenCalledTimes(1)
    expect(mocks.syncFinanceGoal).toHaveBeenCalledTimes(1)
    expect(mocks.syncFinanceTransaction).toHaveBeenCalledTimes(1)
  })

  it('FINANCE：五個子項目游標都已追上時不重複 pull，但仍會推送待送出草稿', async () => {
    const caughtUp = '2026-07-30T00:00:00Z'
    await offlineDb.syncMeta.bulkPut([
      { module: 'financeAccount', lastSyncedAt: caughtUp },
      { module: 'financeCategory', lastSyncedAt: caughtUp },
      { module: 'financeBudget', lastSyncedAt: caughtUp },
      { module: 'financeGoal', lastSyncedAt: caughtUp },
      { module: 'financeTransaction', lastSyncedAt: caughtUp },
    ])
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [
          {
            module: SystemModuleCode.FINANCE,
            latest_updated_at: caughtUp,
            sub_items: financeSubItems(),
          },
        ],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.pushFinanceTransaction).toHaveBeenCalledTimes(1)
    expect(mocks.syncFinanceAccount).not.toHaveBeenCalled()
    expect(mocks.syncFinanceTransaction).not.toHaveBeenCalled()
  })

  it('FINANCE：即使五個子項目游標都已追上（曾經中過分類斷鏈競態的裝置），仍會嘗試一次分類斷鏈修復', async () => {
    // 對照組：舊行為下，這種「游標已追上但資料曾經寫壞」的裝置會因為 needsSync() 回傳 false
    // 而永遠碰不到 syncCategoryFromServer() 裡的修復邏輯。
    const caughtUp = '2026-07-30T00:00:00Z'
    await offlineDb.syncMeta.bulkPut([
      { module: 'financeAccount', lastSyncedAt: caughtUp },
      { module: 'financeCategory', lastSyncedAt: caughtUp },
      { module: 'financeBudget', lastSyncedAt: caughtUp },
      { module: 'financeGoal', lastSyncedAt: caughtUp },
      { module: 'financeTransaction', lastSyncedAt: caughtUp },
    ])
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [
          {
            module: SystemModuleCode.FINANCE,
            latest_updated_at: caughtUp,
            sub_items: financeSubItems(),
          },
        ],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.ensureFinanceCategoryLinksRepaired).toHaveBeenCalledTimes(1)
    // 修復本身跟「有沒有新資料要拉」無關：即使不觸發 syncFromServer，修復仍要跑過一次。
    expect(mocks.syncFinanceAccount).not.toHaveBeenCalled()
  })

  it('FINANCE：只有其中一個子項目（例如 Transaction）游標落後時，只拉那一個子項目，其餘 4 個不重複 pull', async () => {
    // 對照 sub_items 拆分前的舊行為：舊版只有單一 latest_updated_at，交易異動會讓其餘 4 張
    // 幾乎不動的表也被誤判成落後、跟著整批重拉；拆分後每張表各自比對自己的檢查點。
    const caughtUp = '2026-07-30T00:00:00Z'
    const newer = '2026-08-01T00:00:00Z'
    const behind = '2026-07-20T00:00:00Z'
    await offlineDb.syncMeta.bulkPut([
      { module: 'financeAccount', lastSyncedAt: caughtUp },
      { module: 'financeCategory', lastSyncedAt: caughtUp },
      { module: 'financeBudget', lastSyncedAt: caughtUp },
      { module: 'financeGoal', lastSyncedAt: caughtUp },
      { module: 'financeTransaction', lastSyncedAt: behind },
    ])
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [
          {
            module: SystemModuleCode.FINANCE,
            latest_updated_at: newer,
            sub_items: financeSubItems({ transaction: newer }),
          },
        ],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.syncFinanceTransaction).toHaveBeenCalledTimes(1)
    expect(mocks.syncFinanceAccount).not.toHaveBeenCalled()
    expect(mocks.syncFinanceCategory).not.toHaveBeenCalled()
    expect(mocks.syncFinanceBudget).not.toHaveBeenCalled()
    expect(mocks.syncFinanceGoal).not.toHaveBeenCalled()
  })

  it('FINANCE：排在前面的子項目（Goal）同步失敗時，不擋住後面的 Transaction', async () => {
    const behind = '2026-07-20T00:00:00Z'
    const newer = '2026-08-01T00:00:00Z'
    await offlineDb.syncMeta.bulkPut([
      { module: 'financeAccount', lastSyncedAt: behind },
      { module: 'financeCategory', lastSyncedAt: behind },
      { module: 'financeBudget', lastSyncedAt: behind },
      { module: 'financeGoal', lastSyncedAt: behind },
      { module: 'financeTransaction', lastSyncedAt: behind },
    ])
    mocks.syncFinanceGoal.mockRejectedValueOnce(new Error('goal unresolved'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [
          {
            module: SystemModuleCode.FINANCE,
            latest_updated_at: newer,
            sub_items: financeSubItems({
              account: newer,
              category: newer,
              budget: newer,
              goal: newer,
              transaction: newer,
            }),
          },
        ],
      }),
    )

    const result = await checkAndSyncAllModules()

    expect(mocks.syncFinanceGoal).toHaveBeenCalledTimes(1)
    expect(mocks.syncFinanceTransaction).toHaveBeenCalledTimes(1)
    expect(mocks.markServerUnavailable).not.toHaveBeenCalled()
    // 子項目 pull 失敗不可回報成「同步完成」：模組要列入失敗，UI 才不會顯示成功
    expect(result.failedModules).toEqual([SystemModuleCode.FINANCE])
    warn.mockRestore()
  })

  it('FINANCE：sub_items 缺失（例如舊版後端還沒部署）時安全退化成不拉，不會誤判成需要同步', async () => {
    await offlineDb.syncMeta.bulkPut([
      { module: 'financeTransaction', lastSyncedAt: '2026-07-20T00:00:00Z' },
    ])
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [{ module: SystemModuleCode.FINANCE, latest_updated_at: '2026-08-01T00:00:00Z' }],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.syncFinanceTransaction).not.toHaveBeenCalled()
    expect(mocks.syncFinanceAccount).not.toHaveBeenCalled()
    // push 仍然無條件跑，不受 sub_items 缺失影響
    expect(mocks.pushFinanceTransaction).toHaveBeenCalledTimes(1)
  })

  it('單一模組同步失敗不擋其他模組', async () => {
    mocks.syncDietLog.mockRejectedValueOnce(new Error('network down'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [
          { module: SystemModuleCode.DIET_LOG, latest_updated_at: '2026-07-30T00:00:00Z' },
          { module: SystemModuleCode.WORKOUT_LOG, latest_updated_at: '2026-07-30T00:00:00Z' },
        ],
      }),
    )

    await checkAndSyncAllModules()

    expect(mocks.syncDietLog).toHaveBeenCalledTimes(1)
    expect(mocks.syncWorkoutLog).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('result:false 時安靜停止，不丟例外', async () => {
    mocks.getStatus.mockResolvedValueOnce({ result: false, data: null })

    await expect(checkAndSyncAllModules()).resolves.toMatchObject({ status: 'skipped' })
    expect(mocks.syncBodyMetric).not.toHaveBeenCalled()
  })

  it('regression：短時間內併發呼叫共用同一次檢查，不會併發打兩次 checkpoint API', async () => {
    let resolveStatus: (value: ReturnType<typeof statusResponse>) => void = () => undefined
    mocks.getStatus.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveStatus = resolve
        }),
    )

    const first = checkAndSyncAllModules()
    const second = checkAndSyncAllModules()

    // 兩次呼叫還在進行中就先斷言：只打了一次 checkpoint API，證明第二次呼叫是共用同一個
    // in-flight promise，而不是各自獨立跑一輪（避免 pull cursor 交錯讀寫）。
    expect(mocks.getStatus).toHaveBeenCalledTimes(1)
    resolveStatus(statusResponse({ modules: [] }))
    await Promise.all([first, second])

    // 上一次呼叫（無論成功或失敗）結束後鎖一定要重置，否則之後的連線恢復／背景重試都會被永久卡死
    mocks.getStatus.mockResolvedValueOnce(statusResponse({ modules: [] }))
    await checkAndSyncAllModules()
    expect(mocks.getStatus).toHaveBeenCalledTimes(2)
  })

  describe('rerunIfBusy 排隊再跑一輪', () => {
    it('進行中時帶 rerunIfBusy 的呼叫等舊輪結束後另跑完整一輪（多個呼叫共用同一排隊輪），一般呼叫仍共用舊 promise', async () => {
      let resolveFirst: (value: ReturnType<typeof statusResponse>) => void = () => undefined
      mocks.getStatus.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve
          }),
      )
      mocks.getStatus.mockResolvedValueOnce(
        statusResponse({
          modules: [{ module: SystemModuleCode.DIET_LOG, latest_updated_at: null }],
        }),
      )

      const first = checkAndSyncAllModules()
      const plain = checkAndSyncAllModules()
      const rerunA = checkAndSyncAllModules({ rerunIfBusy: true })
      const rerunB = checkAndSyncAllModules({ rerunIfBusy: true })
      expect(plain).toBe(first)
      expect(mocks.getStatus).toHaveBeenCalledTimes(1)

      resolveFirst(statusResponse({ modules: [] }))

      const [firstResult, rerunAResult, rerunBResult] = await Promise.all([first, rerunA, rerunB])
      expect(firstResult.status).toBe('skipped')
      expect(mocks.getStatus).toHaveBeenCalledTimes(2)
      expect(mocks.pushDietLog).toHaveBeenCalledTimes(1)
      expect(rerunAResult.status).toBe('ok')
      expect(rerunBResult).toBe(rerunAResult)
    })

    it('沒有進行中的同步時，rerunIfBusy 等同一般呼叫（只跑一輪）', async () => {
      mocks.getStatus.mockResolvedValueOnce(statusResponse({ modules: [] }))

      await checkAndSyncAllModules({ rerunIfBusy: true })

      expect(mocks.getStatus).toHaveBeenCalledTimes(1)
    })
  })

  describe('結果物件', () => {
    it('C-05：push 回報 conflict／blocked 造成的 undelivered 不擋其他模組 pull，且列入 failedModules', async () => {
      mocks.pushDietLog.mockResolvedValue({ networkDown: false, undelivered: 2 })
      mocks.getStatus.mockResolvedValue(
        statusResponse({
          modules: [
            { module: SystemModuleCode.DIET_LOG, latest_updated_at: null },
            { module: SystemModuleCode.BODY_METRIC, latest_updated_at: '2026-07-01T00:00:00Z' },
          ],
        }),
      )

      const result = await checkAndSyncAllModules()

      expect(result.undelivered).toBe(2)
      expect(result.failedModules).toContain(SystemModuleCode.DIET_LOG)
      expect(mocks.syncBodyMetric).toHaveBeenCalledTimes(1)
    })

    const dietOnly = (): ReturnType<typeof statusResponse> =>
      statusResponse({
        modules: [{ module: SystemModuleCode.DIET_LOG, latest_updated_at: '2026-07-30T00:00:00Z' }],
      })

    it('全部順利：status ok、undelivered 0、failedModules 空', async () => {
      mocks.getStatus.mockResolvedValueOnce(dietOnly())

      await expect(checkAndSyncAllModules()).resolves.toEqual({
        status: 'ok',
        undelivered: 0,
        failedModules: [],
      })
    })

    it('所有模組都被跳過（同步全關／無權限／未註冊）時 status skipped，不誤報 ok', async () => {
      mocks.isSyncEnabled.mockReturnValue(false)
      mocks.getStatus.mockResolvedValueOnce(dietOnly())
      await expect(checkAndSyncAllModules()).resolves.toMatchObject({ status: 'skipped' })

      mocks.isSyncEnabled.mockReturnValue(true)
      mocks.hasModule.mockReturnValue(false)
      mocks.getStatus.mockResolvedValueOnce(dietOnly())
      await expect(checkAndSyncAllModules()).resolves.toMatchObject({ status: 'skipped' })

      mocks.hasModule.mockReturnValue(true)
      mocks.getStatus.mockResolvedValueOnce(
        statusResponse({
          modules: [{ module: 'unknown_module' as SystemModuleCode, latest_updated_at: null }],
        }),
      )
      await expect(checkAndSyncAllModules()).resolves.toMatchObject({ status: 'skipped' })
    })

    it('只要有任一模組實際執行過就不是 skipped（其餘被跳過）', async () => {
      mocks.isSyncEnabled.mockImplementation(
        (module: SystemModuleCode) => module === SystemModuleCode.DIET_LOG,
      )
      mocks.getStatus.mockResolvedValueOnce(
        statusResponse({
          modules: [
            { module: SystemModuleCode.BODY_METRIC, latest_updated_at: null },
            { module: SystemModuleCode.DIET_LOG, latest_updated_at: null },
          ],
        }),
      )

      await expect(checkAndSyncAllModules()).resolves.toMatchObject({ status: 'ok' })
    })

    it('未登入或 result:false：status skipped', async () => {
      mocks.isLoggedIn = false
      await expect(checkAndSyncAllModules()).resolves.toMatchObject({ status: 'skipped' })

      mocks.isLoggedIn = true
      mocks.getStatus.mockResolvedValueOnce({ result: false, data: null })
      await expect(checkAndSyncAllModules()).resolves.toMatchObject({ status: 'skipped' })
    })

    it('push 回報 networkDown：status unreachable，不誤報 ok', async () => {
      mocks.pushDietLog.mockResolvedValueOnce({ networkDown: true })
      mocks.getStatus.mockResolvedValueOnce(dietOnly())

      await expect(checkAndSyncAllModules()).resolves.toMatchObject({ status: 'unreachable' })
    })

    it('pull 階段伺服器連不上：status unreachable', async () => {
      mocks.syncDietLog.mockRejectedValueOnce(
        new AppError({ message: '逾時', code: 'SYS_UNAVAILABLE', status: 503, handled: true }),
      )
      mocks.getStatus.mockResolvedValueOnce(dietOnly())

      await expect(checkAndSyncAllModules()).resolves.toMatchObject({ status: 'unreachable' })
    })

    it('各模組 push 的 undelivered 累加，並列入 failedModules', async () => {
      mocks.pushDietLog.mockResolvedValueOnce({ networkDown: false, undelivered: 2 })
      mocks.pushBodyMetric.mockResolvedValueOnce({ networkDown: false, undelivered: 3 })
      mocks.getStatus.mockResolvedValueOnce(
        statusResponse({
          modules: [
            { module: SystemModuleCode.DIET_LOG, latest_updated_at: null },
            { module: SystemModuleCode.BODY_METRIC, latest_updated_at: null },
            { module: SystemModuleCode.WORKOUT_LOG, latest_updated_at: null },
          ],
        }),
      )

      await expect(checkAndSyncAllModules()).resolves.toEqual({
        status: 'ok',
        undelivered: 5,
        failedModules: [SystemModuleCode.DIET_LOG, SystemModuleCode.BODY_METRIC],
      })
    })

    it('FINANCE 各資源 push 有未送達：全域 undelivered 累加且 failedModules 含 FINANCE', async () => {
      mocks.pushFinanceAccount.mockResolvedValueOnce({ networkDown: false, undelivered: 1 })
      mocks.pushFinanceTransaction.mockResolvedValueOnce({ networkDown: false, undelivered: 2 })
      mocks.getStatus.mockResolvedValueOnce(
        statusResponse({
          modules: [{ module: SystemModuleCode.FINANCE, latest_updated_at: null }],
        }),
      )

      await expect(checkAndSyncAllModules()).resolves.toEqual({
        status: 'ok',
        undelivered: 3,
        failedModules: [SystemModuleCode.FINANCE],
      })
    })

    it('模組同步拋出非連線錯誤：列入 failedModules，整體仍 ok', async () => {
      mocks.pushDietLog.mockRejectedValueOnce(new Error('boom'))
      mocks.getStatus.mockResolvedValueOnce(dietOnly())

      await expect(checkAndSyncAllModules()).resolves.toEqual({
        status: 'ok',
        undelivered: 0,
        failedModules: [SystemModuleCode.DIET_LOG],
      })
    })
  })

  describe('舊裝置一次性補漏', () => {
    it('尚未完成過補漏、且無本機待送出草稿：呼叫 runFullResync，不再額外跑一次一般 needsSyncSub 路徑', async () => {
      await markAllReposRepaired(['workoutLog'])
      // 游標已追上伺服器最新時間：若走一般比對邏輯不會觸發同步，藉此證明補漏判斷確實獨立於
      // 時間比對，不受「兩邊時間相等」影響。
      await offlineDb.syncMeta.put({ module: 'workoutLog', lastSyncedAt: '2026-07-30T00:00:00Z' })
      mocks.getStatus.mockResolvedValueOnce(
        statusResponse({
          modules: [
            { module: SystemModuleCode.WORKOUT_LOG, latest_updated_at: '2026-07-30T00:00:00Z' },
          ],
        }),
      )

      await checkAndSyncAllModules()

      expect(mocks.runFullResync).toHaveBeenCalledTimes(1)
      expect(mocks.syncWorkoutLog).not.toHaveBeenCalled()
    })

    it('尚未完成過補漏、但有未送出的本機草稿：延後補漏，仍照舊走一般 needsSyncSub 路徑', async () => {
      await markAllReposRepaired(['dietLog'])
      mocks.listPending.mockResolvedValueOnce([{ clientUuid: 'draft-1' }])
      mocks.getStatus.mockResolvedValueOnce(
        statusResponse({
          modules: [
            { module: SystemModuleCode.DIET_LOG, latest_updated_at: '2026-07-30T00:00:00Z' },
          ],
        }),
      )

      await checkAndSyncAllModules()

      expect(mocks.runFullResync).not.toHaveBeenCalled()
      expect(mocks.syncDietLog).toHaveBeenCalledTimes(1)
    })

    it('已完成過補漏的子資源：不再重複呼叫 runFullResync', async () => {
      mocks.getStatus.mockResolvedValueOnce(
        statusResponse({
          modules: [
            { module: SystemModuleCode.BODY_METRIC, latest_updated_at: '2026-07-30T00:00:00Z' },
          ],
        }),
      )

      await checkAndSyncAllModules()

      expect(mocks.runFullResync).not.toHaveBeenCalled()
      expect(mocks.syncBodyMetric).toHaveBeenCalledTimes(1)
    })
  })
})
