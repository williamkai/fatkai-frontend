/**
 * `finance_budget_mirror` 表的 CRUD——Local-Only 模式的預算資料。items 整批內嵌在 record 裡，
 * 更新時有傳就整批取代（比照後端 update_budget 的 items 語意）。
 */
import { offlineDb } from '@/offline/storage/db'
import { findByLocalId } from '@/offline/storage/localId'
import {
  createMirrorTableHelpers,
  type RevisionWriteOutcome,
} from '@/offline/mirror/createMirrorTableHelpers'
import { nextRevision } from '@/offline/mirror/mirrorRevision'

import { getCurrentPeriod } from './budgetPeriod'
import { findParentRecord } from './categoryTree'
import { roundHalfUp } from '@/core/utils/numeric'
import type {
  FinanceBudgetMirrorRecord,
  FinanceBudgetSyncStatus,
  FinanceCategoryMirrorRecord,
  FinanceTransactionMirrorRecord,
  OfflineBudgetInput,
} from './types'

const tableHelpers = createMirrorTableHelpers<FinanceBudgetMirrorRecord, FinanceBudgetSyncStatus>(
  offlineDb.financeBudgetMirror,
  'synced',
)

/** 線上直送更新的版本憑證與回應寫回（見 offline/mirror/onlineMutation.ts） */
export const mirrorTable = tableHelpers

export async function listBudgets(): Promise<FinanceBudgetMirrorRecord[]> {
  return offlineDb.financeBudgetMirror.toArray()
}

/** 畫面用的本機合成 id（見 localIdFromClientUuid）反查紀錄，走 clientUuid 主鍵索引 */
export async function getByLocalId(
  localId: number,
): Promise<FinanceBudgetMirrorRecord | undefined> {
  return findByLocalId(offlineDb.financeBudgetMirror, localId)
}

export async function getByClientUuid(
  clientUuid: string,
): Promise<FinanceBudgetMirrorRecord | undefined> {
  return offlineDb.financeBudgetMirror.get(clientUuid)
}

/** 已經有 serverId（同步過）的欄位更新才標記 pending_update；還沒同步過就維持 pending_create，
 *  比照 body-metric/offline/mirrorRepository.ts 的 updateDraft 判斷邏輯。 */
function nextSyncStatus(
  existing: FinanceBudgetMirrorRecord,
): FinanceBudgetMirrorRecord['syncStatus'] {
  return existing.serverId == null ? 'pending_create' : 'pending_update'
}

export async function createBudget(input: OfflineBudgetInput): Promise<FinanceBudgetMirrorRecord> {
  const record: FinanceBudgetMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    syncStatus: 'pending_create',
    localRevision: 1,
    ...input,
  }
  await offlineDb.financeBudgetMirror.put(record)
  return record
}

export interface BudgetUpdatePatch {
  name?: string
  billingStartDay?: number
  totalLimitAmount?: number | null
  isActive?: boolean
  items?: OfflineBudgetInput['items']
}

/** period_type 建立後不可變更（比照後端 BudgetUpdate 沒有 period_type 欄位），patch 不接受這個欄位 */
export async function updateBudget(
  clientUuid: string,
  patch: BudgetUpdatePatch,
): Promise<FinanceBudgetMirrorRecord | null> {
  const existing = await getByClientUuid(clientUuid)
  if (!existing) return null
  const updated: FinanceBudgetMirrorRecord = {
    ...existing,
    name: patch.name ?? existing.name,
    billingStartDay: patch.billingStartDay ?? existing.billingStartDay,
    totalLimitAmount:
      patch.totalLimitAmount !== undefined ? patch.totalLimitAmount : existing.totalLimitAmount,
    isActive: patch.isActive ?? existing.isActive,
    items: patch.items ?? existing.items,
    syncStatus: nextSyncStatus(existing),
    localRevision: nextRevision(existing),
  }
  await offlineDb.financeBudgetMirror.put(updated)
  return updated
}

/** 從沒推送過（serverId 為 null）直接整列刪除；已經同步過的原地標記 pending_delete，
 *  等下次 push 時才真的呼叫 API 刪除——比照其他模組的 deleteDraft 判斷邏輯。 */
export async function deleteBudget(clientUuid: string): Promise<void> {
  const existing = await getByClientUuid(clientUuid)
  if (!existing) return
  if (existing.serverId == null) {
    await offlineDb.financeBudgetMirror.delete(clientUuid)
    return
  }
  await offlineDb.financeBudgetMirror.update(clientUuid, {
    syncStatus: 'pending_delete',
    localRevision: nextRevision(existing),
  })
}

export const listPending = tableHelpers.listPending

export const setStatus = tableHelpers.setStatus

/**
 * Push 成功後：原地把這筆標成 synced，帶入伺服器 id，不刪除——鏡像要永久留著。
 * 以送出當下的草稿做 compare-and-set（M-013）：等待 API 期間使用者又編輯或刪除，只帶入 serverId，
 * 保留較新的本機內容與待送出狀態。
 */
export function markSyncedIfUnchanged(
  pushed: FinanceBudgetMirrorRecord,
  serverId: number,
): Promise<RevisionWriteOutcome> {
  return tableHelpers.markSyncedIfRevisionUnchanged(
    pushed,
    { serverId },
    {
      idPatch: { serverId },
      supersededStatus: (current) =>
        current.syncStatus === 'pending_delete' ? 'pending_delete' : 'pending_update',
    },
  )
}

/** Pull sync／線上直送成功後直接映射寫入用：整列覆蓋 */
export const upsertFromServer = tableHelpers.upsertFromServer

export const removeRecord = tableHelpers.removeRecord

/** Pull sync 逐筆套用用：本機有未上傳的草稿時跳過覆寫／刪除，見 createMirrorTableHelpers.ts。 */
export const applyServerItem = tableHelpers.applyServerItem

/** 比照後端 has_delete_references 的 budget_item_exists 子查詢：分類是否仍被任一預算明細引用。
 *  待同步刪除的預算不算：後端刪預算時會一併刪掉明細（finance_budget_service.py::delete_budget）。 */
export async function hasCategoryReference(categoryClientUuid: string): Promise<boolean> {
  const budgets = (await listBudgets()).filter((budget) => budget.syncStatus !== 'pending_delete')
  return budgets.some((budget) =>
    budget.items.some((item) => item.categoryClientUuid === categoryClientUuid),
  )
}

export interface BudgetItemSpend {
  categoryClientUuid: string
  limitAmount: number
  spentAmount: number
  remainingAmount: number
  isOverBudget: boolean
}

export interface BudgetSpendSummary {
  periodStart: string
  periodEnd: string
  totalLimit: number | null
  totalSpent: number
  totalRemaining: number | null
  isOverTotal: boolean
  items: BudgetItemSpend[]
}

/** 比照後端 build_budget_category_rollup_ids（app/features/finance/utils/budget_category.py）：
 *  預算明細若綁的是父分類，花費要把「父分類本身 + 其直接子分類」一併加總；葉子分類（沒有子分類）
 *  維持只比對自己。分類階層最多兩層（見 finance_category_service.py 的建立驗證），故只找直接子分類即可。 */
function buildRollupClientUuids(
  categoryClientUuid: string,
  categories: FinanceCategoryMirrorRecord[],
): string[] {
  const childUuids = categories
    .filter((c) => findParentRecord(c, categories)?.clientUuid === categoryClientUuid)
    .map((c) => c.clientUuid)
  return childUuids.length > 0 ? [categoryClientUuid, ...childUuids] : [categoryClientUuid]
}

/**
 * 對照後端 finance_budget_service.py::_build_summary，含 build_budget_category_rollup_ids 的父/子
 * 分類 rollup：預算明細綁父分類時，子分類底下的交易也要算進這個明細的花費，不能只精準比對
 * categoryClientUuid（本機分類支援使用者自建父子階層，見 CategoryFormDialog.vue 的父分類選擇）。
 *
 * 捨入順序照後端：totalSpent 是「各分類原始加總後才捨入一次」，不是「各分類已捨入金額再加總」。
 */
export function computeSummary(
  budget: FinanceBudgetMirrorRecord,
  transactions: FinanceTransactionMirrorRecord[],
  categories: FinanceCategoryMirrorRecord[],
  now: Date = new Date(),
): BudgetSpendSummary {
  const period = getCurrentPeriod(budget.periodType, budget.billingStartDay, now)
  const startMs = new Date(period.periodStartUtcIso).getTime()
  const endMs = new Date(period.periodEndExclusiveUtcIso).getTime()

  let totalSpentRaw = 0
  const items: BudgetItemSpend[] = budget.items.map((item) => {
    const rollupClientUuids = buildRollupClientUuids(item.categoryClientUuid, categories)
    const spentRaw = transactions
      .filter((tx) => {
        if (tx.transactionType !== 'expense') return false
        if (tx.categoryClientUuid == null) return false
        if (!rollupClientUuids.includes(tx.categoryClientUuid)) return false
        const txMs = new Date(tx.transactionAt).getTime()
        return txMs >= startMs && txMs < endMs
      })
      .reduce((sum, tx) => sum + tx.amount, 0)
    totalSpentRaw += spentRaw

    const remainingAmount = roundHalfUp(item.limitAmount - spentRaw, 2)
    return {
      categoryClientUuid: item.categoryClientUuid,
      limitAmount: item.limitAmount,
      spentAmount: roundHalfUp(spentRaw, 2),
      remainingAmount,
      isOverBudget: remainingAmount < 0,
    }
  })

  // 比照後端：無分類明細但有總上限時，總上限涵蓋該期全部 expense（含無分類），不能回報 0
  if (items.length === 0 && budget.totalLimitAmount != null) {
    totalSpentRaw = transactions
      .filter((tx) => {
        if (tx.transactionType !== 'expense') return false
        const txMs = new Date(tx.transactionAt).getTime()
        return txMs >= startMs && txMs < endMs
      })
      .reduce((sum, tx) => sum + tx.amount, 0)
  }

  const totalLimit = budget.totalLimitAmount
  const totalRemaining = totalLimit != null ? roundHalfUp(totalLimit - totalSpentRaw, 2) : null

  return {
    periodStart: period.periodStart,
    periodEnd: period.periodEnd,
    totalLimit,
    totalSpent: roundHalfUp(totalSpentRaw, 2),
    totalRemaining,
    isOverTotal: totalRemaining != null && totalRemaining < 0,
    items,
  }
}
