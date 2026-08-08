/**
 * App 啟動／連線恢復時的同步協調層：先把每個模組本機待送出的離線草稿推上去（沒有草稿時
 * 內部 listPending() 回傳空陣列，等於零額外 API 呼叫），再打一次跨模組 checkpoint
 * （/v1/sync/status），只對本機 sync_meta 游標落後、且使用者開啟該模組同步開關的模組，
 * 才呼叫該模組既有的 offline/pullSync.ts::syncFromServer()。單一模組失敗不擋其他模組。
 *
 * 這是全站唯一自動觸發背景同步的地方：各模組 useXSync.ts composable 不再各自於
 * onMounted／shouldUseOnlinePath 變動時重複觸發，避免每次進頁面都打一次 API。
 */
import { useAuthStore } from '@/stores/auth'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import { SystemModuleCode } from '@/core/types'
import { offlineDb } from './db'
import { syncStatusAPI, type SyncStatusItem } from './syncStatusApi'
import { isPwaStandaloneNow } from './useIsPwaStandalone'

import {
  SYNC_MODULE_KEY as BODY_METRIC_META_KEY,
  syncFromServer as syncBodyMetricFromServer,
} from '@/features/body-metric/offline/pullSync'
import { pushAllPendingBodyMetric } from '@/features/body-metric/offline/pushQueue'
import {
  SYNC_MODULE_KEY as FOOD_CATALOG_META_KEY,
  syncFromServer as syncFoodCatalogFromServer,
} from '@/features/food-library/offline/pullSync'
import { pushAllPendingFood } from '@/features/food-library/offline/pushQueue'
import {
  SYNC_MODULE_KEY as EXERCISE_CATALOG_META_KEY,
  syncFromServer as syncExerciseCatalogFromServer,
} from '@/features/exercise-library/offline/pullSync'
import { pushAllPendingExercises } from '@/features/exercise-library/offline/pushQueue'
import {
  SYNC_MODULE_KEY as DIET_LOG_META_KEY,
  syncFromServer as syncDietLogFromServer,
} from '@/features/diet-log/offline/pullSync'
import { pushAllPendingDietLogs } from '@/features/diet-log/offline/pushQueue'
import {
  SYNC_MODULE_KEY as WORKOUT_LOG_META_KEY,
  syncFromServer as syncWorkoutLogFromServer,
} from '@/features/workout-log/offline/pullSync'
import { pushAllPendingWorkoutLogs } from '@/features/workout-log/offline/pushQueue'
import {
  ensureCategoryLinksRepaired as ensureFinanceCategoryLinksRepaired,
  SYNC_MODULE_KEY as FINANCE_ACCOUNT_META_KEY,
  SYNC_MODULE_KEY_BUDGET as FINANCE_BUDGET_META_KEY,
  SYNC_MODULE_KEY_CATEGORY as FINANCE_CATEGORY_META_KEY,
  SYNC_MODULE_KEY_GOAL as FINANCE_GOAL_META_KEY,
  SYNC_MODULE_KEY_TRANSACTION as FINANCE_TRANSACTION_META_KEY,
  syncBudgetFromServer as syncFinanceBudgetFromServer,
  syncCategoryFromServer as syncFinanceCategoryFromServer,
  syncFromServer as syncFinanceAccountFromServer,
  syncGoalFromServer as syncFinanceGoalFromServer,
  syncTransactionFromServer as syncFinanceTransactionFromServer,
} from '@/features/finance/offline/pullSync'
import {
  pushAllPendingAccounts as pushAllPendingFinanceAccounts,
  pushAllPendingBudgets as pushAllPendingFinanceBudgets,
  pushAllPendingCategories as pushAllPendingFinanceCategories,
  pushAllPendingGoals as pushAllPendingFinanceGoals,
  pushAllPendingTransactions as pushAllPendingFinanceTransactions,
} from '@/features/finance/offline/pushQueue'

interface ModuleSyncSub {
  /** 本機 sync_meta 游標鍵 */
  metaKey: string
  /** 對應後端 SyncStatusSubItem.key（"account"／"category"／"budget"／"goal"／"transaction"）；
   *  沒有子資源拆分的模組（Finance 以外全部）不用帶，退回用模組層級的 latest_updated_at 判斷。 */
  subResourceKey?: string
  syncFromServer: () => Promise<void>
}

interface ModuleSyncEntry {
  /** 大多模組只有一個子項目；Finance 底下有 5 張獨立資料表，各自一組 metaKey + syncFromServer，
   *  各自依自己的 subResourceKey 對應的檢查點獨立判斷要不要拉，不會因為其中一張表異動
   *  （通常是交易，異動最頻繁）就連帶把其餘幾乎不動的表也重新整批拉一次。 */
  subs: ModuleSyncSub[]
  pushPending: () => Promise<unknown>
  /** 不受游標是否落後影響、每次同步檢查都該嘗試的自我修復（目前僅 Finance 分類斷鏈修復使用）：
   *  游標已追上伺服器的裝置永遠不會進到 syncFromServer()，若修復邏輯只藏在裡面就永遠碰不到。 */
  ensureRepaired?: () => Promise<void>
  /** 只有已安裝 PWA（standalone）才需要背景同步；一般瀏覽器分頁維持 API-primary，
   *  不寫入本地 Dexie（跟 useIsPwaStandalone.ts 開頭記載的架構原則一致）。 */
  requiresPwaStandalone?: boolean
}

/** Finance 底下有 5 個獨立子項目（帳戶/分類/預算/目標/交易），對外只有一個 ModuleCode.FINANCE。
 *  依 FK 依賴順序處理：Account／Category 是互相獨立的根節點，Budget／Goal 依賴它們，
 *  Transaction 依賴 Account／Category 且獨立於 Budget／Goal，所以排最後。任一子項目失敗不擋
 *  其餘子項目（各自內部已有自己的 try 語意，這裡只是循序呼叫）。push 一律全推，跟「哪張表需要
 *  pull」的判斷無關——本機待送出草稿不管伺服器端有沒有更新都該送。 */
async function pushAllPendingFinance(): Promise<{ networkDown: boolean }> {
  const pushers = [
    pushAllPendingFinanceAccounts,
    pushAllPendingFinanceCategories,
    pushAllPendingFinanceBudgets,
    pushAllPendingFinanceGoals,
    pushAllPendingFinanceTransactions,
  ]
  for (const push of pushers) {
    const result = await push()
    if (result.networkDown) return { networkDown: true }
  }
  return { networkDown: false }
}

const MODULE_SYNC_TABLE: Partial<Record<SystemModuleCode, ModuleSyncEntry>> = {
  [SystemModuleCode.BODY_METRIC]: {
    subs: [{ metaKey: BODY_METRIC_META_KEY, syncFromServer: syncBodyMetricFromServer }],
    pushPending: pushAllPendingBodyMetric,
    requiresPwaStandalone: true,
  },
  [SystemModuleCode.FOOD_LIB]: {
    subs: [{ metaKey: FOOD_CATALOG_META_KEY, syncFromServer: syncFoodCatalogFromServer }],
    pushPending: pushAllPendingFood,
    requiresPwaStandalone: true,
  },
  [SystemModuleCode.EXERCISE_LIB]: {
    subs: [{ metaKey: EXERCISE_CATALOG_META_KEY, syncFromServer: syncExerciseCatalogFromServer }],
    pushPending: pushAllPendingExercises,
    requiresPwaStandalone: true,
  },
  [SystemModuleCode.DIET_LOG]: {
    subs: [{ metaKey: DIET_LOG_META_KEY, syncFromServer: syncDietLogFromServer }],
    pushPending: pushAllPendingDietLogs,
    requiresPwaStandalone: true,
  },
  [SystemModuleCode.WORKOUT_LOG]: {
    subs: [{ metaKey: WORKOUT_LOG_META_KEY, syncFromServer: syncWorkoutLogFromServer }],
    pushPending: pushAllPendingWorkoutLogs,
    requiresPwaStandalone: true,
  },
  [SystemModuleCode.FINANCE]: {
    subs: [
      {
        metaKey: FINANCE_ACCOUNT_META_KEY,
        subResourceKey: 'account',
        syncFromServer: syncFinanceAccountFromServer,
      },
      {
        metaKey: FINANCE_CATEGORY_META_KEY,
        subResourceKey: 'category',
        syncFromServer: syncFinanceCategoryFromServer,
      },
      {
        metaKey: FINANCE_BUDGET_META_KEY,
        subResourceKey: 'budget',
        syncFromServer: syncFinanceBudgetFromServer,
      },
      {
        metaKey: FINANCE_GOAL_META_KEY,
        subResourceKey: 'goal',
        syncFromServer: syncFinanceGoalFromServer,
      },
      {
        metaKey: FINANCE_TRANSACTION_META_KEY,
        subResourceKey: 'transaction',
        syncFromServer: syncFinanceTransactionFromServer,
      },
    ],
    pushPending: pushAllPendingFinance,
    ensureRepaired: ensureFinanceCategoryLinksRepaired,
    requiresPwaStandalone: true,
  },
}

/** latestUpdatedAt 為 null 代表伺服器端尚無資料；游標不存在或落後於伺服器才需要同步 */
async function needsSyncSub(metaKey: string, latestUpdatedAt: string | null): Promise<boolean> {
  if (latestUpdatedAt === null) return false
  const meta = await offlineDb.syncMeta.get(metaKey)
  const lastSyncedAt = meta?.lastSyncedAt ?? null
  return lastSyncedAt === null || latestUpdatedAt > lastSyncedAt
}

/** 有 subResourceKey 就從 sub_items 找對應子資源的檢查點；沒有（Finance 以外的模組）就直接用
 *  模組層級的 latest_updated_at，跟拆分前行為一致。 */
function resolveLatestUpdatedAt(item: SyncStatusItem, sub: ModuleSyncSub): string | null {
  if (!sub.subResourceKey) return item.latest_updated_at
  const match = item.sub_items?.find((s) => s.key === sub.subResourceKey)
  return match?.latest_updated_at ?? null
}

async function syncModuleIfNeeded(item: SyncStatusItem): Promise<void> {
  const entry = MODULE_SYNC_TABLE[item.module]
  if (!entry) return
  if (entry.requiresPwaStandalone && !isPwaStandaloneNow()) return

  const syncSettingsStore = useSyncSettingsStore()
  if (!syncSettingsStore.isSyncEnabled(item.module)) return

  try {
    // 自我修復不看游標是否落後，每次都嘗試一次；游標已追上伺服器的裝置永遠不會走到下面的
    // syncFromServer()，修復必須在這裡獨立跑一次才碰得到。
    await entry.ensureRepaired?.()
    // 伺服器永遠權威：本機異動先推上去，才比對 checkpoint、有更新才拉，避免拉下來的舊資料
    // 蓋掉剛推上去、鏡像裡還沒反映的內容。
    await entry.pushPending()
    for (const sub of entry.subs) {
      const latestUpdatedAt = resolveLatestUpdatedAt(item, sub)
      if (await needsSyncSub(sub.metaKey, latestUpdatedAt)) {
        await sub.syncFromServer()
      }
    }
  } catch (error) {
    console.warn(`[syncOrchestrator] 模組 ${item.module} 同步失敗`, error)
  }
}

/** MODULE_SYNC_TABLE 目前每個模組都是 requiresPwaStandalone: true；非 PWA 裝置打這支 checkpoint
 *  API 不會有任何模組真的動作，純粹是白打一次網路請求。若未來加入不需要 PWA 的模組，這裡會自動放行。 */
function hasPwaIndependentModule(): boolean {
  return Object.values(MODULE_SYNC_TABLE).some((entry) => !entry?.requiresPwaStandalone)
}

/** 未登入時略過（避免對 checkpoint 端點打出必然失敗的 401）；非 PWA 裝置且沒有不需要 PWA 的模組時
 *  也略過（見 hasPwaIndependentModule 的說明） */
export async function checkAndSyncAllModules(): Promise<void> {
  const authStore = useAuthStore()
  if (!authStore.isLoggedIn) return
  if (!isPwaStandaloneNow() && !hasPwaIndependentModule()) return

  const res = await syncStatusAPI.getStatus()
  // 打得到這支 checkpoint API 就代表伺服器連得上（見 stores/serverAvailability.ts）；不管業務結果
  // res.result 是什麼，HTTP 往返本身沒有拋出例外就足以證明連線恢復，讓其餘模組跟著切回線上路徑。
  useServerAvailabilityStore().markServerAvailable()
  if (!res.result || !res.data) return

  for (const item of res.data.modules) {
    await syncModuleIfNeeded(item)
  }
}
