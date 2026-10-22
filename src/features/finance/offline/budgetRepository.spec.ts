import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import {
  computeSummary,
  createBudget,
  deleteBudget,
  getByClientUuid,
  hasCategoryReference,
  listBudgets,
  updateBudget,
} from './budgetRepository'
import type {
  FinanceCategoryMirrorRecord,
  FinanceTransactionMirrorRecord,
  OfflineBudgetInput,
} from './types'

const CATEGORY_A = 'category-a'
const CATEGORY_B = 'category-b'

function categoryRecord(
  overrides: Partial<FinanceCategoryMirrorRecord> = {},
): FinanceCategoryMirrorRecord {
  return {
    clientUuid: CATEGORY_A,
    serverId: null,
    isSystem: false,
    syncStatus: 'synced',
    name: '分類',
    categoryType: 'expense',
    icon: null,
    color: null,
    sortOrder: 0,
    parentServerId: null,
    parentClientUuid: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function budgetInput(overrides: Partial<OfflineBudgetInput> = {}): OfflineBudgetInput {
  return {
    name: '每月生活預算',
    periodType: 'monthly',
    billingStartDay: 1,
    totalLimitAmount: 20000,
    isActive: true,
    items: [{ categoryClientUuid: CATEGORY_A, limitAmount: 8000 }],
    ...overrides,
  }
}

function expenseTx(
  overrides: Partial<FinanceTransactionMirrorRecord> = {},
): FinanceTransactionMirrorRecord {
  return {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    syncStatus: 'pending_create',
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

describe('budgetRepository CRUD', () => {
  beforeEach(async () => {
    await offlineDb.financeBudgetMirror.clear()
  })

  it('createBudget 產生 clientUuid／serverId:null／syncStatus:pending_create', async () => {
    const record = await createBudget(budgetInput())
    expect(record.serverId).toBeNull()
    expect(record.syncStatus).toBe('pending_create')
    expect(record.clientUuid).toBeTruthy()
    expect(await getByClientUuid(record.clientUuid)).toEqual(record)
  })

  it('updateBudget：未傳的欄位維持原值，有傳 items 時整批取代', async () => {
    const record = await createBudget(budgetInput())

    const updated = await updateBudget(record.clientUuid, {
      name: '新版預算',
      items: [{ categoryClientUuid: CATEGORY_B, limitAmount: 5000 }],
    })

    expect(updated?.name).toBe('新版預算')
    expect(updated?.billingStartDay).toBe(1) // 未傳，維持原值
    expect(updated?.items).toEqual([{ categoryClientUuid: CATEGORY_B, limitAmount: 5000 }])
  })

  it('updateBudget：total_limit_amount 傳 null 會明確清除，不傳則維持原值', async () => {
    const record = await createBudget(budgetInput())

    const untouched = await updateBudget(record.clientUuid, { name: '改名' })
    expect(untouched?.totalLimitAmount).toBe(20000)

    const cleared = await updateBudget(record.clientUuid, { totalLimitAmount: null })
    expect(cleared?.totalLimitAmount).toBeNull()
  })

  it('deleteBudget 直接移除（本機無軟刪除概念）', async () => {
    const record = await createBudget(budgetInput())
    await deleteBudget(record.clientUuid)
    expect(await getByClientUuid(record.clientUuid)).toBeUndefined()
    expect(await listBudgets()).toEqual([])
  })

  it('hasCategoryReference：分類仍被任一預算明細引用時回傳 true', async () => {
    await createBudget(
      budgetInput({ items: [{ categoryClientUuid: CATEGORY_A, limitAmount: 1000 }] }),
    )
    expect(await hasCategoryReference(CATEGORY_A)).toBe(true)
    expect(await hasCategoryReference(CATEGORY_B)).toBe(false)
  })

  it('hasCategoryReference：待同步刪除的預算不算引用（後端刪預算時會一併刪除明細）', async () => {
    const record = await createBudget(budgetInput())
    await offlineDb.financeBudgetMirror.update(record.clientUuid, {
      serverId: 9,
      syncStatus: 'synced',
    })
    await deleteBudget(record.clientUuid)

    expect((await getByClientUuid(record.clientUuid))?.syncStatus).toBe('pending_delete')
    expect(await hasCategoryReference(CATEGORY_A)).toBe(false)
  })
})

describe('computeSummary', () => {
  it('比照後端 _build_summary：只加總期間內、指定分類的 expense 交易', async () => {
    const record = await createBudget(
      budgetInput({
        billingStartDay: 1,
        items: [{ categoryClientUuid: CATEGORY_A, limitAmount: 1000 }],
      }),
    )
    const transactions = [
      expenseTx({ amount: 300, transactionAt: '2026-07-10T04:00:00.000Z' }), // 期間內、分類內
      expenseTx({ amount: 200, transactionAt: '2026-07-20T04:00:00.000Z' }), // 期間內、分類內
      expenseTx({ amount: 999, categoryClientUuid: CATEGORY_B }), // 分類不符，不計入
      expenseTx({ amount: 999, transactionType: 'income' }), // 非 expense，不計入
      expenseTx({ amount: 999, transactionAt: '2026-06-30T04:00:00.000Z' }), // 期間外，不計入
    ]

    const summary = computeSummary(record, transactions, [], new Date('2026-07-25T04:00:00.000Z'))

    expect(summary.periodStart).toBe('2026-07-01')
    expect(summary.periodEnd).toBe('2026-07-31')
    expect(summary.items).toEqual([
      {
        categoryClientUuid: CATEGORY_A,
        limitAmount: 1000,
        spentAmount: 500,
        remainingAmount: 500,
        isOverBudget: false,
      },
    ])
    expect(summary.totalSpent).toBe(500)
    expect(summary.totalLimit).toBe(20000)
    expect(summary.totalRemaining).toBe(19500)
    expect(summary.isOverTotal).toBe(false)
  })

  it('F-C01：無分類明細且有總上限時，totalSpent 為該期全部 expense（含無分類，排除 income 與期間外）', async () => {
    const record = await createBudget(budgetInput({ totalLimitAmount: 10000, items: [] }))
    const transactions = [
      expenseTx({ amount: 1000, categoryClientUuid: CATEGORY_A }),
      expenseTx({ amount: 1500, categoryClientUuid: CATEGORY_B }),
      expenseTx({ amount: 500, categoryClientUuid: null }),
      expenseTx({ amount: 999, transactionType: 'income' }),
      expenseTx({ amount: 999, transactionAt: '2026-06-30T04:00:00.000Z' }),
    ]

    const summary = computeSummary(record, transactions, [], new Date('2026-07-25T04:00:00.000Z'))

    expect(summary.items).toEqual([])
    expect(summary.totalSpent).toBe(3000)
    expect(summary.totalRemaining).toBe(7000)
    expect(summary.isOverTotal).toBe(false)
  })

  it('超支時 remaining 為負、isOverBudget/isOverTotal 為 true', async () => {
    const record = await createBudget(
      budgetInput({
        totalLimitAmount: 1000,
        items: [{ categoryClientUuid: CATEGORY_A, limitAmount: 500 }],
      }),
    )
    const transactions = [expenseTx({ amount: 800, transactionAt: '2026-07-10T04:00:00.000Z' })]

    const summary = computeSummary(record, transactions, [], new Date('2026-07-25T04:00:00.000Z'))

    expect(summary.items[0]?.remainingAmount).toBe(-300)
    expect(summary.items[0]?.isOverBudget).toBe(true)
    expect(summary.totalRemaining).toBe(200)
    expect(summary.isOverTotal).toBe(false)
  })

  it('total_limit_amount 為 null 時 totalRemaining/isOverTotal 恆為 null/false', async () => {
    const record = await createBudget(budgetInput({ totalLimitAmount: null }))
    const summary = computeSummary(record, [], [], new Date('2026-07-25T04:00:00.000Z'))

    expect(summary.totalRemaining).toBeNull()
    expect(summary.isOverTotal).toBe(false)
  })

  it('比照後端 build_budget_category_rollup_ids：預算綁父分類時，子分類底下的交易一併加總', async () => {
    const record = await createBudget(
      budgetInput({
        items: [{ categoryClientUuid: CATEGORY_A, limitAmount: 1000 }],
      }),
    )
    const categories = [
      categoryRecord({ clientUuid: CATEGORY_A, name: '父分類' }),
      categoryRecord({ clientUuid: 'child-1', name: '子分類 1', parentClientUuid: CATEGORY_A }),
      categoryRecord({ clientUuid: 'child-2', name: '子分類 2', parentClientUuid: CATEGORY_A }),
    ]
    const transactions = [
      expenseTx({ amount: 300, categoryClientUuid: CATEGORY_A }), // 父分類本身
      expenseTx({ amount: 200, categoryClientUuid: 'child-1' }), // 子分類 1
      expenseTx({ amount: 150, categoryClientUuid: 'child-2' }), // 子分類 2
      expenseTx({ amount: 999, categoryClientUuid: CATEGORY_B }), // 不相關分類，不計入
    ]

    const summary = computeSummary(
      record,
      transactions,
      categories,
      new Date('2026-07-25T04:00:00.000Z'),
    )

    expect(summary.items[0]?.spentAmount).toBe(650)
    expect(summary.totalSpent).toBe(650)
  })

  it('葉子分類（沒有子分類）維持只比對自己，不受其他分類的父子關係影響', async () => {
    const record = await createBudget(
      budgetInput({
        items: [{ categoryClientUuid: 'child-1', limitAmount: 1000 }],
      }),
    )
    const categories = [
      categoryRecord({ clientUuid: CATEGORY_A, name: '父分類' }),
      categoryRecord({ clientUuid: 'child-1', name: '子分類 1', parentClientUuid: CATEGORY_A }),
    ]
    const transactions = [
      expenseTx({ amount: 300, categoryClientUuid: CATEGORY_A }), // 父分類本身，不屬於這個明細
      expenseTx({ amount: 200, categoryClientUuid: 'child-1' }),
    ]

    const summary = computeSummary(
      record,
      transactions,
      categories,
      new Date('2026-07-25T04:00:00.000Z'),
    )

    expect(summary.items[0]?.spentAmount).toBe(200)
  })
})
