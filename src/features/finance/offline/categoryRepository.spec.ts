import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'
import { offlineDb } from '@/core/offline/db'
import { createBudget } from './budgetRepository'
import { hasReferences } from './categoryRepository'
import type { FinanceTransactionMirrorRecord } from './types'

const CATEGORY_A = 'category-a'
const CATEGORY_B = 'category-b'

function expenseTx(
  overrides: Partial<FinanceTransactionMirrorRecord> = {},
): FinanceTransactionMirrorRecord {
  return {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    syncStatus: 'local',
    accountClientUuid: 'account-1',
    categoryClientUuid: CATEGORY_A,
    transactionType: 'expense',
    amount: 100,
    transactionAt: '2026-07-15T04:00:00.000Z',
    merchant: null,
    description: null,
    note: null,
    transferAccountClientUuid: null,
    ...overrides,
  }
}

/** 比照後端 has_delete_references：仍被交易或預算明細引用的分類不可刪除 */
describe('hasReferences', () => {
  beforeEach(async () => {
    await offlineDb.financeTransactionMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
  })

  it('被交易引用時回傳 true', async () => {
    await offlineDb.financeTransactionMirror.put(expenseTx())
    expect(await hasReferences(CATEGORY_A)).toBe(true)
  })

  it('被預算明細引用時回傳 true（本次擴充）', async () => {
    await createBudget({
      name: '每月生活預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: null,
      isActive: true,
      items: [{ categoryClientUuid: CATEGORY_A, limitAmount: 1000 }],
    })
    expect(await hasReferences(CATEGORY_A)).toBe(true)
  })

  it('完全沒有引用時回傳 false', async () => {
    expect(await hasReferences(CATEGORY_B)).toBe(false)
  })
})
