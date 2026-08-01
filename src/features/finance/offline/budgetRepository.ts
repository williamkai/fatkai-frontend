/**
 * `finance_budget_mirror` 表的 CRUD——Local-Only 模式的預算資料。items 整批內嵌在 record 裡，
 * 更新時有傳就整批取代（比照後端 update_budget 的 items 語意）。
 */
import { offlineDb } from '@/core/offline/db'

import { getCurrentPeriod } from './budgetPeriod'
import { roundHalfUp } from '@/core/utils/numeric'
import type {
  FinanceBudgetMirrorRecord,
  FinanceTransactionMirrorRecord,
  OfflineBudgetInput,
} from './types'

export async function listBudgets(): Promise<FinanceBudgetMirrorRecord[]> {
  return offlineDb.financeBudgetMirror.toArray()
}

export async function getByClientUuid(
  clientUuid: string,
): Promise<FinanceBudgetMirrorRecord | undefined> {
  return offlineDb.financeBudgetMirror.get(clientUuid)
}

export async function createBudget(input: OfflineBudgetInput): Promise<FinanceBudgetMirrorRecord> {
  const record: FinanceBudgetMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    syncStatus: 'local',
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
  }
  await offlineDb.financeBudgetMirror.put(updated)
  return updated
}

export async function deleteBudget(clientUuid: string): Promise<void> {
  await offlineDb.financeBudgetMirror.delete(clientUuid)
}

/** 比照後端 has_delete_references 的 budget_item_exists 子查詢：分類是否仍被任一預算明細引用 */
export async function hasCategoryReference(categoryClientUuid: string): Promise<boolean> {
  const budgets = await listBudgets()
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

/**
 * 對照後端 finance_budget_service.py::_build_summary。本機分類一律扁平（parent_id 永遠 null，
 * 見 useFinanceCategories.ts 的 mirrorToItem），backend 的 parent/child rollup 天生是 no-op，
 * 這裡直接用 categoryClientUuid 精準比對即可，不用重做 rollup。
 *
 * 捨入順序照後端：totalSpent 是「各分類原始加總後才捨入一次」，不是「各分類已捨入金額再加總」。
 */
export function computeSummary(
  budget: FinanceBudgetMirrorRecord,
  transactions: FinanceTransactionMirrorRecord[],
  now: Date = new Date(),
): BudgetSpendSummary {
  const period = getCurrentPeriod(budget.periodType, budget.billingStartDay, now)
  const startMs = new Date(period.periodStartUtcIso).getTime()
  const endMs = new Date(period.periodEndExclusiveUtcIso).getTime()

  let totalSpentRaw = 0
  const items: BudgetItemSpend[] = budget.items.map((item) => {
    const spentRaw = transactions
      .filter((tx) => {
        if (tx.transactionType !== 'expense') return false
        if (tx.categoryClientUuid !== item.categoryClientUuid) return false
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
