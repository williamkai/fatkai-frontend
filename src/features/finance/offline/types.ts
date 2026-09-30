import type {
  AccountNature,
  AccountType,
  BudgetPeriodType,
  CategoryType,
  GoalStatus,
} from '../types'

/**
 * Finance 五個子項目（Account/Category/Budget/Goal/Transaction）都已拉齊成跟其他模組一致的
 * 逐筆待送出佇列模型：
 * - `pending_create`：本機新建立、還沒有 `serverId`，等待推送。
 * - `pending_update`：已經同步過（有 `serverId`）但本機又修改，等待推送更新。
 * - `synced`：已成功推上伺服器，且沒有待送出的異動。
 * - `blocked`：推送時遇到 403，需要使用者手動重試（見 useModuleSyncMode.ts 其他模組的同一套語意）。
 * Account 不支援真正刪除（只有 close/reactivate，本質是欄位更新），所以不需要 `pending_delete`；
 * 其餘四個子項目都支援真正刪除，多一個 `pending_delete`。
 */
export type FinanceAccountSyncStatus = 'synced' | 'pending_create' | 'pending_update' | 'blocked'
/** Category 支援真正刪除，所以比 Account 多一個 `pending_delete`。 */
export type FinanceCategorySyncStatus =
  | 'synced'
  | 'pending_create'
  | 'pending_update'
  | 'pending_delete'
  | 'blocked'
/** Budget 支援真正刪除，跟 Category 同一套五態。 */
export type FinanceBudgetSyncStatus =
  | 'synced'
  | 'pending_create'
  | 'pending_update'
  | 'pending_delete'
  | 'blocked'
/** Goal 支援真正刪除，跟 Category/Budget 同一套五態。 */
export type FinanceGoalSyncStatus =
  | 'synced'
  | 'pending_create'
  | 'pending_update'
  | 'pending_delete'
  | 'blocked'
/** Transaction 支援真正刪除，跟 Category/Budget/Goal 同一套五態。 */
export type FinanceTransactionSyncStatus =
  | 'synced'
  | 'pending_create'
  | 'pending_update'
  | 'pending_delete'
  | 'blocked'

export interface OfflineAccountInput {
  name: string
  accountType: AccountType
  accountNature: AccountNature
  currency: string
  initialBalance: number
  note: string | null
  creditCardSettings: {
    creditLimit: number | null
    billingDay: number | null
    paymentDueDay: number | null
  } | null
}

/**
 * Local-Only 不支援建立帳戶階層（parent/child、分割）；但同步模式下從伺服器拉回的子帳會保留
 * parentServerId，讀取時推導父子關係（M-015）。
 */
export interface FinanceAccountMirrorRecord extends OfflineAccountInput {
  clientUuid: string
  serverId: number | null
  currentBalance: number
  isClosed: boolean
  /** 父帳戶的伺服器 id（子帳才有；只由伺服器資料帶入）。讀取時由 useFinanceAccounts 在同一批鏡像中
   *  反查父子關係，推導 children／is_leaf／family_balance（M-015）。舊資料沒有此欄位，視為無父帳。
   *  非索引欄位，不需 Dexie 版本升級。 */
  parentServerId?: number | null
  /** 本機封存／重新啟用後還沒送到伺服器的動作：後端用獨立的 `/close`、`/reactivate` 端點，不是一般 PATCH
   *  欄位，所以要另外記下來推送（見 pushQueue.ts）。離線內先封存再重新啟用會互相抵銷成 null。
   *  舊資料沒有這個欄位，一律視為 null。 */
  pendingClosedAction?: 'close' | 'reactivate' | null
  syncStatus: FinanceAccountSyncStatus
  /** 本機版本：每次使用者意圖造成的本機寫入 +1，供推送／線上回應做 compare-and-set（見 offline/mirror/mirrorRevision.ts）；舊資料無此欄位視為 0 */
  localRevision?: number
}

export interface OfflineCategoryInput {
  name: string
  categoryType: CategoryType
  icon: string | null
  color: string | null
  sortOrder: number
  /** 父分類的伺服器 id：Pull sync／推送成功回填等「伺服器來源」寫入路徑使用，讀取時才查表解析成
   *  本機合成 id，見 categoryRepository.ts::resolveDisplayParentId。與 parentClientUuid 互斥，
   *  同一筆最多其中一個非 null，比照 diet-log 的 foodServerId/foodClientUuid 雙欄位模式。 */
  parentServerId: number | null
  /** 使用者在本機選到「還沒推送過的草稿」當父分類時使用；推送成功後改寫回 parentServerId 並清空。 */
  parentClientUuid: string | null
}

export interface FinanceCategoryMirrorRecord extends OfflineCategoryInput {
  clientUuid: string
  serverId: number | null
  /** 系統分類一律視為已同步，不會進入待送出佇列——見 categoryRepository.ts::buildSeedRecords */
  isSystem: boolean
  syncStatus: FinanceCategorySyncStatus
  /** 本機版本：每次使用者意圖造成的本機寫入 +1，供推送／線上回應做 compare-and-set（見 offline/mirror/mirrorRevision.ts）；舊資料無此欄位視為 0 */
  localRevision?: number
  createdAt: string
  updatedAt: string
}

export interface OfflineTransactionInput {
  accountClientUuid: string
  categoryClientUuid: string | null
  transactionType: 'income' | 'expense' | 'transfer' | 'adjustment_add' | 'adjustment_sub'
  amount: number
  transactionAt: string
  merchant: string | null
  description: string | null
  note: string | null
  transferAccountClientUuid: string | null
}

export interface FinanceTransactionMirrorRecord extends OfflineTransactionInput {
  clientUuid: string
  serverId: number | null
  syncStatus: FinanceTransactionSyncStatus
  /** 本機版本：每次使用者意圖造成的本機寫入 +1，供推送／線上回應做 compare-and-set（見 offline/mirror/mirrorRevision.ts）；舊資料無此欄位視為 0 */
  localRevision?: number
}

export interface OfflineBudgetItemInput {
  categoryClientUuid: string
  limitAmount: number
}

/** items 整批內嵌（非獨立 table）：預算明細本來就整批取代，不需要獨立查詢/引用，比照後端 BudgetRead.items 內嵌設計 */
export interface OfflineBudgetInput {
  name: string
  periodType: BudgetPeriodType
  billingStartDay: number
  totalLimitAmount: number | null
  isActive: boolean
  items: OfflineBudgetItemInput[]
}

export interface FinanceBudgetMirrorRecord extends OfflineBudgetInput {
  clientUuid: string
  serverId: number | null
  syncStatus: FinanceBudgetSyncStatus
  /** 本機版本：每次使用者意圖造成的本機寫入 +1，供推送／線上回應做 compare-and-set（見 offline/mirror/mirrorRevision.ts）；舊資料無此欄位視為 0 */
  localRevision?: number
}

export interface OfflineGoalInput {
  name: string
  targetAmount: number
  linkedAccountClientUuid: string
  targetDate: string | null
  note: string | null
}

/**
 * `status` 是使用者最後寫入的值；讀取時 active/completed 會依連結帳戶的即時餘額重新推導
 * （見 offline/linkedGoalSync.ts），archived 是使用者手動設定、不會被自動推翻。
 */
export interface FinanceGoalMirrorRecord extends OfflineGoalInput {
  clientUuid: string
  serverId: number | null
  status: GoalStatus
  syncStatus: FinanceGoalSyncStatus
  /** 本機版本：每次使用者意圖造成的本機寫入 +1，供推送／線上回應做 compare-and-set（見 offline/mirror/mirrorRevision.ts）；舊資料無此欄位視為 0 */
  localRevision?: number
}
