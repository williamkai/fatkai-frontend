/**
 * App 啟動／連線恢復時的同步協調層：打一次跨模組 checkpoint（/v1/sync/status），
 * 只對本機 sync_meta 游標落後、且使用者開啟該模組同步開關的模組，才呼叫該模組既有的
 * offline/pullSync.ts::syncFromServer()。單一模組失敗不擋其他模組。
 */
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import { SystemModuleCode } from '@/core/types'
import { offlineDb } from './db'
import { syncStatusAPI, type SyncStatusItem } from './syncStatusApi'

import {
  SYNC_MODULE_KEY as BODY_METRIC_META_KEY,
  syncFromServer as syncBodyMetricFromServer,
} from '@/features/body-metric/offline/pullSync'
import {
  SYNC_MODULE_KEY as FOOD_CATALOG_META_KEY,
  syncFromServer as syncFoodCatalogFromServer,
} from '@/features/food-library/offline/pullSync'
import {
  SYNC_MODULE_KEY as EXERCISE_CATALOG_META_KEY,
  syncFromServer as syncExerciseCatalogFromServer,
} from '@/features/exercise-library/offline/pullSync'
import {
  SYNC_MODULE_KEY as DIET_LOG_META_KEY,
  syncFromServer as syncDietLogFromServer,
} from '@/features/diet-log/offline/pullSync'
import {
  SYNC_MODULE_KEY as WORKOUT_LOG_META_KEY,
  syncFromServer as syncWorkoutLogFromServer,
} from '@/features/workout-log/offline/pullSync'

interface ModuleSyncEntry {
  metaKey: string
  syncFromServer: () => Promise<void>
}

const MODULE_SYNC_TABLE: Partial<Record<SystemModuleCode, ModuleSyncEntry>> = {
  [SystemModuleCode.BODY_METRIC]: {
    metaKey: BODY_METRIC_META_KEY,
    syncFromServer: syncBodyMetricFromServer,
  },
  [SystemModuleCode.FOOD_LIB]: {
    metaKey: FOOD_CATALOG_META_KEY,
    syncFromServer: syncFoodCatalogFromServer,
  },
  [SystemModuleCode.EXERCISE_LIB]: {
    metaKey: EXERCISE_CATALOG_META_KEY,
    syncFromServer: syncExerciseCatalogFromServer,
  },
  [SystemModuleCode.DIET_LOG]: {
    metaKey: DIET_LOG_META_KEY,
    syncFromServer: syncDietLogFromServer,
  },
  [SystemModuleCode.WORKOUT_LOG]: {
    metaKey: WORKOUT_LOG_META_KEY,
    syncFromServer: syncWorkoutLogFromServer,
  },
}

/** latest_updated_at 為 null 代表伺服器端尚無資料；本機游標不存在或落後於伺服器才需要同步 */
async function needsSync(entry: ModuleSyncEntry, latestUpdatedAt: string | null): Promise<boolean> {
  if (latestUpdatedAt === null) return false
  const meta = await offlineDb.syncMeta.get(entry.metaKey)
  const lastSyncedAt = meta?.lastSyncedAt ?? null
  return lastSyncedAt === null || latestUpdatedAt > lastSyncedAt
}

async function syncModuleIfNeeded(item: SyncStatusItem): Promise<void> {
  const entry = MODULE_SYNC_TABLE[item.module]
  if (!entry) return

  const syncSettingsStore = useSyncSettingsStore()
  if (!syncSettingsStore.isSyncEnabled(item.module)) return

  try {
    if (await needsSync(entry, item.latest_updated_at)) {
      await entry.syncFromServer()
    }
  } catch (error) {
    console.warn(`[syncOrchestrator] 模組 ${item.module} 同步失敗`, error)
  }
}

/** 未登入時略過（避免對 checkpoint 端點打出必然失敗的 401） */
export async function checkAndSyncAllModules(): Promise<void> {
  const authStore = useAuthStore()
  if (!authStore.isLoggedIn) return

  const res = await syncStatusAPI.getStatus()
  if (!res.result || !res.data) return

  for (const item of res.data.modules) {
    await syncModuleIfNeeded(item)
  }
}
