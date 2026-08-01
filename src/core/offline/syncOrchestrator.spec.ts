import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import { offlineDb } from './db'
import { checkAndSyncAllModules } from './syncOrchestrator'
import type { SyncStatusResponse } from './syncStatusApi'

const mocks = vi.hoisted(() => ({
  getStatus: vi.fn(),
  isLoggedIn: true,
  isSyncEnabled: vi.fn((module: SystemModuleCode) => module !== undefined),
  syncBodyMetric: vi.fn(),
  syncDietLog: vi.fn(),
  syncExerciseCatalog: vi.fn(),
  syncFoodCatalog: vi.fn(),
  syncWorkoutLog: vi.fn(),
}))

vi.mock('./syncStatusApi', () => ({
  syncStatusAPI: { getStatus: mocks.getStatus },
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ isLoggedIn: mocks.isLoggedIn }),
}))
vi.mock('@/stores/syncSettings', () => ({
  useSyncSettingsStore: () => ({ isSyncEnabled: mocks.isSyncEnabled }),
}))
vi.mock('@/features/body-metric/offline/pullSync', () => ({
  SYNC_MODULE_KEY: 'bodyMetric',
  syncFromServer: mocks.syncBodyMetric,
}))
vi.mock('@/features/food-library/offline/pullSync', () => ({
  SYNC_MODULE_KEY: 'foodCatalog',
  syncFromServer: mocks.syncFoodCatalog,
}))
vi.mock('@/features/exercise-library/offline/pullSync', () => ({
  SYNC_MODULE_KEY: 'exerciseCatalog',
  syncFromServer: mocks.syncExerciseCatalog,
}))
vi.mock('@/features/diet-log/offline/pullSync', () => ({
  SYNC_MODULE_KEY: 'dietLog',
  syncFromServer: mocks.syncDietLog,
}))
vi.mock('@/features/workout-log/offline/pullSync', () => ({
  SYNC_MODULE_KEY: 'workoutLog',
  syncFromServer: mocks.syncWorkoutLog,
}))

function statusResponse(overrides: Partial<SyncStatusResponse> = {}) {
  return { result: true, data: { modules: [], ...overrides } }
}

describe('checkAndSyncAllModules', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.isLoggedIn = true
    mocks.isSyncEnabled.mockReturnValue(true)
    await offlineDb.syncMeta.clear()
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

  it('FINANCE 等不支援 PWA 增量同步的模組會被安靜跳過', async () => {
    mocks.getStatus.mockResolvedValueOnce(
      statusResponse({
        modules: [{ module: SystemModuleCode.FINANCE, latest_updated_at: '2026-07-30T00:00:00Z' }],
      }),
    )

    await expect(checkAndSyncAllModules()).resolves.toBeUndefined()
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

    await expect(checkAndSyncAllModules()).resolves.toBeUndefined()
    expect(mocks.syncBodyMetric).not.toHaveBeenCalled()
  })
})
