import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/core/offline/db'
import { createBudget } from './budgetRepository'
import { ensureSeeded, hasReferences, listCategories } from './categoryRepository'
import { DEFAULT_CATEGORIES } from './defaultCategories'
import type { FinanceTransactionMirrorRecord } from './types'

const mocks = vi.hoisted(() => ({
  listDefaults: vi.fn(),
}))

vi.mock('../api/categories', () => ({
  financeCategoryAPI: {
    listDefaults: mocks.listDefaults,
  },
}))

const CATEGORY_A = 'category-a'
const CATEGORY_B = 'category-b'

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

describe('ensureSeeded', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeCategoryMirror.clear()
  })

  it('listDefaults 成功時，種子的是真正的系統分類（真正 serverId／isSystem=true／synced）', async () => {
    mocks.listDefaults.mockResolvedValue({
      result: true,
      data: [
        { id: 1, name: '餐飲', category_type: 'expense', icon: '🍜', color: '#FF7043' },
        { id: 2, name: '薪資收入', category_type: 'income', icon: '💼', color: '#4CAF50' },
      ],
    })

    await ensureSeeded()
    const records = await listCategories()

    expect(records).toHaveLength(2)
    expect(records.every((r) => r.isSystem === true && r.syncStatus === 'synced')).toBe(true)
    expect(records.map((r) => r.serverId).sort()).toEqual([1, 2])
    expect(records.find((r) => r.name === '餐飲')?.color).toBe('#FF7043')
  })

  it('listDefaults 失敗時，退回內建的 12 項預設清單（serverId=null／isSystem=false／synced，不會被誤推送）', async () => {
    mocks.listDefaults.mockRejectedValue(new Error('network down'))

    await ensureSeeded()
    const records = await listCategories()

    expect(records).toHaveLength(DEFAULT_CATEGORIES.length)
    expect(records.every((r) => r.serverId === null && r.isSystem === false)).toBe(true)
    expect(records.every((r) => r.syncStatus === 'synced')).toBe(true)
  })

  it('listDefaults 回傳空陣列時，也退回內建清單', async () => {
    mocks.listDefaults.mockResolvedValue({ result: true, data: [] })

    await ensureSeeded()
    const records = await listCategories()

    expect(records).toHaveLength(DEFAULT_CATEGORIES.length)
  })

  it('本機已有分類時不重新種子，不呼叫 listDefaults', async () => {
    mocks.listDefaults.mockResolvedValue({ result: true, data: [] })
    await ensureSeeded()
    mocks.listDefaults.mockClear()

    await ensureSeeded()

    expect(mocks.listDefaults).not.toHaveBeenCalled()
  })
})
