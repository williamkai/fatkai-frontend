/**
 * 全站唯一的 Dexie（IndexedDB）實例。Dexie 慣例是單一 db 檔集中宣告所有表的 schema
 * 版本，之後 Note／WorkoutSession／DietLog 等 pilot 加表時，在這裡 `version(n+1)` 累加即可。
 *
 * Row 型別以 `import type` 從各 feature 引入——僅型別、零執行期耦合，是 offline 層唯一
 * 允許的對 feature 反向依賴，用來讓 Dexie table 保有型別推斷。
 */
import Dexie, { type Table } from 'dexie'

import type { BodyMetricMirrorRecord } from '@/features/body-metric/offline/types'
import type { DietLogMirrorRecord } from '@/features/diet-log/offline/types'
import type {
  FoodCatalogMirrorRecord,
  FoodCategoryMirrorRecord,
  FoodOptionMirrorRecord,
  FoodVendorMirrorRecord,
} from '@/features/food-library/offline/types'
import type { ExerciseCatalogMirrorRecord } from '@/features/exercise-library/offline/types'
import type { WorkoutSessionMirrorRecord } from '@/features/workout-log/offline/types'
import type {
  FinanceAccountMirrorRecord,
  FinanceBudgetMirrorRecord,
  FinanceCategoryMirrorRecord,
  FinanceGoalMirrorRecord,
  FinanceTransactionMirrorRecord,
} from '@/features/finance/offline/types'

/** `profile_snapshot` 表的 row 形狀：僅供離線計算使用的唯讀欄位快取 */
export interface ProfileSnapshotRecord {
  userUuid: string
  gender: 'M' | 'F' | 'O' | null
  birthday: string | null
  goalType: string | null
  calorieOffset: number | null
  /** 飲食日報表目標熱量對比用；後端沒有 profile 時 fallback 20/30/50，見 dashboardCompute.ts */
  proteinRatio: number | null
  fatRatio: number | null
  carbsRatio: number | null
  /** 熱量平衡洞察 goal_progress 用 */
  targetWeightKg: number | null
  /** 設定頁「基本資料」表單離線優先顯示用；不影響任何離線計算 */
  nickname: string | null
  purpose: string | null
}

/** `sync_meta` 表的 row 形狀：每個 Cloud-Synced 模組各自的 Pull sync 游標 */
export interface SyncMetaRecord {
  module: string
  lastSyncedAt: string | null
}

export class AppOfflineDatabase extends Dexie {
  profileSnapshot!: Table<ProfileSnapshotRecord, string>
  bodyMetricMirror!: Table<BodyMetricMirrorRecord, string>
  syncMeta!: Table<SyncMetaRecord, string>
  foodCatalogMirror!: Table<FoodCatalogMirrorRecord, string>
  foodVendorMirror!: Table<FoodVendorMirrorRecord, number>
  foodCategoryMirror!: Table<FoodCategoryMirrorRecord, number>
  foodOptionMirror!: Table<FoodOptionMirrorRecord, string>
  exerciseCatalogMirror!: Table<ExerciseCatalogMirrorRecord, string>
  dietLogMirror!: Table<DietLogMirrorRecord, string>
  workoutSessionMirror!: Table<WorkoutSessionMirrorRecord, string>
  financeAccountMirror!: Table<FinanceAccountMirrorRecord, string>
  financeCategoryMirror!: Table<FinanceCategoryMirrorRecord, string>
  financeTransactionMirror!: Table<FinanceTransactionMirrorRecord, string>
  financeBudgetMirror!: Table<FinanceBudgetMirrorRecord, string>
  financeGoalMirror!: Table<FinanceGoalMirrorRecord, string>

  constructor() {
    super('williamkai-offline')
    // v1 的 body_metric_drafts 只存待同步草稿、同步成功就砍掉——local-mirror-sync-design.md
    // 定案要改成本地永久鏡像（含已同步紀錄），v0 pilot 未發布、無使用者資料需要遷移，直接砍表換新表。
    this.version(1).stores({
      profile_snapshot: 'userUuid',
      body_metric_drafts: 'clientUuid, syncStatus, recordDate',
    })
    this.version(2).stores({
      profile_snapshot: 'userUuid',
      body_metric_drafts: null,
      body_metric_mirror: 'clientUuid, serverId, syncStatus, recordDate',
      sync_meta: 'module',
    })
    // v3：食物/動作庫本地目錄快取（公開 wiki + 自己的私人/Fork，供離線瀏覽與離線建立飲食/健身紀錄時選用）、
    // 飲食紀錄與訓練紀錄本地鏡像。皆統一以 clientUuid 當主鍵，同一套慣例，見 local-mirror-sync-design.md。
    this.version(3).stores({
      profile_snapshot: 'userUuid',
      body_metric_mirror: 'clientUuid, serverId, syncStatus, recordDate',
      sync_meta: 'module',
      food_catalog_mirror: 'clientUuid, serverId, syncStatus, isPublic',
      exercise_catalog_mirror: 'clientUuid, serverId, syncStatus, isPublic',
      diet_log_mirror: 'clientUuid, serverId, syncStatus, recordAt',
      workout_session_mirror: 'clientUuid, serverId, syncStatus, startTime',
    })
    // v4：財務模組 Local-Only 資料層（帳戶／分類／交易）。這個模組跟前面幾個 Cloud-Synced 模組不同，
    // 資料預設就只活在本機，只有使用者主動開啟同步才會推上伺服器——見 useFinanceAccessMode.ts。
    this.version(4).stores({
      profile_snapshot: 'userUuid',
      body_metric_mirror: 'clientUuid, serverId, syncStatus, recordDate',
      sync_meta: 'module',
      food_catalog_mirror: 'clientUuid, serverId, syncStatus, isPublic',
      exercise_catalog_mirror: 'clientUuid, serverId, syncStatus, isPublic',
      diet_log_mirror: 'clientUuid, serverId, syncStatus, recordAt',
      workout_session_mirror: 'clientUuid, serverId, syncStatus, startTime',
      finance_account_mirror: 'clientUuid, serverId, syncStatus',
      finance_category_mirror: 'clientUuid, serverId, syncStatus, categoryType',
      finance_transaction_mirror:
        'clientUuid, serverId, syncStatus, accountClientUuid, transactionAt',
    })
    // v5：財務模組補上預算／目標的 Local-Only 資料層，跟 v4 的帳戶／分類／交易同一套慣例。
    this.version(5).stores({
      profile_snapshot: 'userUuid',
      body_metric_mirror: 'clientUuid, serverId, syncStatus, recordDate',
      sync_meta: 'module',
      food_catalog_mirror: 'clientUuid, serverId, syncStatus, isPublic',
      exercise_catalog_mirror: 'clientUuid, serverId, syncStatus, isPublic',
      diet_log_mirror: 'clientUuid, serverId, syncStatus, recordAt',
      workout_session_mirror: 'clientUuid, serverId, syncStatus, startTime',
      finance_account_mirror: 'clientUuid, serverId, syncStatus',
      finance_category_mirror: 'clientUuid, serverId, syncStatus, categoryType',
      finance_transaction_mirror:
        'clientUuid, serverId, syncStatus, accountClientUuid, transactionAt',
      finance_budget_mirror: 'clientUuid, serverId, syncStatus, isActive',
      finance_goal_mirror: 'clientUuid, serverId, syncStatus, linkedAccountClientUuid, status',
    })
    // v6：食物新增廠商／分類／過敏原／咖啡因（見後端 food-vendor-catalog-frontend.md）。
    // 1) 新增廠商、分類、營養選項三張參考表（無游標，連線時整份取代）。
    // 2) 舊裝置的食物鏡像沒有 vendors／category_name／allergens，且伺服器 updated_at 沒變就不會被
    //    增量同步更新，所以升級時清掉「已同步」的食物列與同步游標／修復標記，強制完整重新同步一次。
    //    離線手打、尚未推上伺服器的草稿（serverId 為 null）是使用者資料，必須保留。
    this.version(6)
      .stores({
        food_vendor_mirror: 'id',
        food_category_mirror: 'id',
        food_option_mirror: 'kind',
      })
      .upgrade(async (tx) => {
        await tx
          .table('food_catalog_mirror')
          .filter((row: FoodCatalogMirrorRecord) => row.serverId !== null)
          .delete()
        await tx.table('sync_meta').bulkDelete(['foodCatalog', 'foodCatalog::pullSyncRepairV1'])
      })
    this.profileSnapshot = this.table('profile_snapshot')
    this.bodyMetricMirror = this.table('body_metric_mirror')
    this.syncMeta = this.table('sync_meta')
    this.foodCatalogMirror = this.table('food_catalog_mirror')
    this.foodVendorMirror = this.table('food_vendor_mirror')
    this.foodCategoryMirror = this.table('food_category_mirror')
    this.foodOptionMirror = this.table('food_option_mirror')
    this.exerciseCatalogMirror = this.table('exercise_catalog_mirror')
    this.dietLogMirror = this.table('diet_log_mirror')
    this.workoutSessionMirror = this.table('workout_session_mirror')
    this.financeAccountMirror = this.table('finance_account_mirror')
    this.financeCategoryMirror = this.table('finance_category_mirror')
    this.financeTransactionMirror = this.table('finance_transaction_mirror')
    this.financeBudgetMirror = this.table('finance_budget_mirror')
    this.financeGoalMirror = this.table('finance_goal_mirror')
  }
}

export const offlineDb = new AppOfflineDatabase()
