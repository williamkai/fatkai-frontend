import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import { SyncIncompleteError } from '@/offline/sync/pullSyncCursor'
import {
  syncBudgetFromServer,
  syncCategoryFromServer,
  syncFromServer,
  syncGoalFromServer,
  syncTransactionFromServer,
  toBudgetMirrorRecord,
  toCategoryMirrorRecord,
  toGoalMirrorRecord,
  toMirrorRecord,
  toTransactionMirrorRecord,
} from './pullSync'
import type { AccountItem, BudgetItem, CategoryItem, GoalItem, TransactionItem } from '../types'
import type { FinanceAccountMirrorRecord, FinanceCategoryMirrorRecord } from './types'

const mocks = vi.hoisted(() => {
  const EMPTY_PAGE = {
    result: true,
    data: { items: [], total: 0, page: 1, per_page: 100, total_pages: 1 },
  }
  return {
    accountSync: vi.fn(),
    categorySync: vi.fn(),
    budgetSync: vi.fn(),
    goalSync: vi.fn(),
    transactionSync: vi.fn(),
    listDefaults: vi.fn(),
    EMPTY_PAGE,
  }
})

vi.mock('../api', () => ({
  financeAccountAPI: { sync: mocks.accountSync },
  financeCategoryAPI: { sync: mocks.categorySync },
  financeBudgetAPI: { sync: mocks.budgetSync },
  financeGoalAPI: { sync: mocks.goalSync },
  financeTransactionAPI: { sync: mocks.transactionSync },
}))

vi.mock('../api/categories', () => ({
  financeCategoryAPI: { listDefaults: mocks.listDefaults },
}))

const REPAIR_MARKER = 'financeCategoryLinkRepairV1'

function accountItem(
  overrides: Partial<AccountItem & { deleted_at: string | null }> = {},
): AccountItem & { deleted_at: string | null } {
  return {
    id: 1,
    client_uuid: 'acc-1',
    name: '現金',
    account_type: 'cash',
    account_nature: 'asset',
    currency: 'TWD',
    initial_balance: 0,
    current_balance: 1000,
    note: null,
    credit_card_settings: null,
    parent_id: null,
    is_leaf: true,
    is_bookable: true,
    children_balance_sum: 0,
    family_balance: 1000,
    children: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    deleted_at: null,
    ...overrides,
  }
}

async function seedAccountMirror(
  overrides: Partial<FinanceAccountMirrorRecord> = {},
): Promise<void> {
  await offlineDb.financeAccountMirror.put({
    clientUuid: 'acc-1',
    serverId: 1,
    name: '現金',
    accountType: 'cash',
    accountNature: 'asset',
    currency: 'TWD',
    initialBalance: 0,
    currentBalance: 1000,
    note: null,
    creditCardSettings: null,
    isClosed: false,
    syncStatus: 'synced',
    ...overrides,
  })
}

async function seedCategoryMirror(
  overrides: Partial<FinanceCategoryMirrorRecord> = {},
): Promise<void> {
  await offlineDb.financeCategoryMirror.put({
    clientUuid: 'cat-1',
    serverId: 10,
    name: '餐飲',
    categoryType: 'expense',
    icon: '🍜',
    color: '#FF7043',
    sortOrder: 0,
    parentServerId: null,
    parentClientUuid: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    isSystem: false,
    syncStatus: 'synced',
    ...overrides,
  })
}

function page<T>(items: T[]): {
  result: true
  data: { items: T[]; total: number; page: number; per_page: number; total_pages: number }
} {
  return {
    result: true,
    data: { items, total: items.length, page: 1, per_page: 100, total_pages: 1 },
  }
}

describe('syncCategoryFromServer 的分類斷鏈一次性修復', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.categorySync.mockResolvedValue(mocks.EMPTY_PAGE)
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.syncMeta.clear()
  })

  it('系統分類種好、Budget/Transaction 游標已存在時：清掉游標並標記已修復', async () => {
    mocks.listDefaults.mockResolvedValue({
      result: true,
      data: [{ id: 1, name: '餐飲', category_type: 'expense', icon: '🍜', color: '#FF7043' }],
    })
    await offlineDb.syncMeta.put({ module: 'financeBudget', lastSyncedAt: '2026-01-01T00:00:00Z' })
    await offlineDb.syncMeta.put({
      module: 'financeTransaction',
      lastSyncedAt: '2026-01-01T00:00:00Z',
    })

    await syncCategoryFromServer()

    expect(await offlineDb.syncMeta.get('financeBudget')).toBeUndefined()
    expect(await offlineDb.syncMeta.get('financeTransaction')).toBeUndefined()
    expect(await offlineDb.syncMeta.get(REPAIR_MARKER)).toBeDefined()
  })

  it('已經修復過（標記存在）：不會重複清游標', async () => {
    mocks.listDefaults.mockResolvedValue({
      result: true,
      data: [{ id: 1, name: '餐飲', category_type: 'expense', icon: '🍜', color: '#FF7043' }],
    })
    await offlineDb.syncMeta.put({ module: REPAIR_MARKER, lastSyncedAt: '2026-01-01T00:00:00Z' })
    await offlineDb.syncMeta.put({ module: 'financeBudget', lastSyncedAt: '2026-02-01T00:00:00Z' })
    await offlineDb.syncMeta.put({
      module: 'financeTransaction',
      lastSyncedAt: '2026-02-01T00:00:00Z',
    })

    await syncCategoryFromServer()

    expect((await offlineDb.syncMeta.get('financeBudget'))?.lastSyncedAt).toBe(
      '2026-02-01T00:00:00Z',
    )
    expect((await offlineDb.syncMeta.get('financeTransaction'))?.lastSyncedAt).toBe(
      '2026-02-01T00:00:00Z',
    )
  })

  it('系統分類還沒種好（真的離線）：不清游標也不標記已修復，下次還會重試', async () => {
    mocks.listDefaults.mockRejectedValue(new Error('network down'))
    await offlineDb.syncMeta.put({ module: 'financeBudget', lastSyncedAt: '2026-01-01T00:00:00Z' })
    await offlineDb.syncMeta.put({
      module: 'financeTransaction',
      lastSyncedAt: '2026-01-01T00:00:00Z',
    })

    await syncCategoryFromServer()

    expect(await offlineDb.syncMeta.get('financeBudget')).toBeDefined()
    expect(await offlineDb.syncMeta.get('financeTransaction')).toBeDefined()
    expect(await offlineDb.syncMeta.get(REPAIR_MARKER)).toBeUndefined()
  })
})

describe('toCategoryMirrorRecord', () => {
  function categoryItem(overrides: Partial<CategoryItem> = {}): CategoryItem {
    return {
      id: 42,
      client_uuid: 'server-c1',
      name: '外食',
      category_type: 'expense',
      icon: '🍜',
      color: '#FF7043',
      sort_order: 3,
      is_system: false,
      parent_id: 10,
      parent: null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
      ...overrides,
    }
  }

  it('完整映射 sort_order／parent_id／created_at／updated_at，parent_id 原樣存成 parentServerId 供讀取時查表解析', () => {
    const record = toCategoryMirrorRecord(categoryItem())

    expect(record).toMatchObject({
      clientUuid: 'server-c1',
      serverId: 42,
      sortOrder: 3,
      parentServerId: 10,
      parentClientUuid: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
      isSystem: false,
      syncStatus: 'synced',
    })
  })

  it('頂層分類（parent_id 為 null）映射出 parentServerId 為 null', () => {
    const record = toCategoryMirrorRecord(categoryItem({ parent_id: null }))

    expect(record.parentServerId).toBeNull()
  })
})

describe('toMirrorRecord（Account）', () => {
  it('完整映射，無信用卡設定時 creditCardSettings 為 null', () => {
    const record = toMirrorRecord(accountItem())

    expect(record).toMatchObject({
      clientUuid: 'acc-1',
      serverId: 1,
      name: '現金',
      currentBalance: 1000,
      creditCardSettings: null,
      isClosed: false,
      syncStatus: 'synced',
    })
  })

  it('有信用卡設定時完整映射三個欄位', () => {
    const record = toMirrorRecord(
      accountItem({
        credit_card_settings: {
          id: 1,
          credit_limit: 50000,
          billing_day: 5,
          payment_due_day: 20,
          default_payment_account_id: null,
        },
      }),
    )

    expect(record.creditCardSettings).toEqual({
      creditLimit: 50000,
      billingDay: 5,
      paymentDueDay: 20,
    })
  })
})

describe('syncFromServer（Account）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.accountSync.mockResolvedValue(mocks.EMPTY_PAGE)
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.syncMeta.clear()
  })

  it('分頁抓到不足一頁就停止，寫入游標為最後一筆的 updated_at', async () => {
    mocks.accountSync.mockResolvedValueOnce(
      page([accountItem({ updated_at: '2026-01-05T00:00:00Z' })]),
    )

    await syncFromServer()

    expect(await offlineDb.financeAccountMirror.get('acc-1')).toBeDefined()
    expect((await offlineDb.syncMeta.get('financeAccount'))?.lastSyncedAt).toBe(
      '2026-01-05T00:00:00Z',
    )
    expect(mocks.accountSync).toHaveBeenCalledTimes(1)
  })

  it('deleted_at 非 null（已封存）時保留並標成 isClosed，讓底下的歷史交易仍找得到帳戶', async () => {
    await seedAccountMirror()
    mocks.accountSync.mockResolvedValueOnce(
      page([accountItem({ deleted_at: '2026-01-05T00:00:00Z' })]),
    )

    await syncFromServer()

    expect(await offlineDb.financeAccountMirror.get('acc-1')).toMatchObject({
      isClosed: true,
      syncStatus: 'synced',
    })
  })

  it('在其他裝置重新啟用（deleted_at 回到 null）時，isClosed 改回 false', async () => {
    await offlineDb.financeAccountMirror.put({
      ...toMirrorRecord(accountItem()),
      isClosed: true,
    })
    mocks.accountSync.mockResolvedValueOnce(page([accountItem({ deleted_at: null })]))

    await syncFromServer()

    expect((await offlineDb.financeAccountMirror.get('acc-1'))?.isClosed).toBe(false)
  })

  it('res.result 為 false 時拋出 SyncIncompleteError，不寫游標', async () => {
    mocks.accountSync.mockResolvedValueOnce({ result: false, data: null })

    await expect(syncFromServer()).rejects.toBeInstanceOf(SyncIncompleteError)

    expect(await offlineDb.syncMeta.get('financeAccount')).toBeUndefined()
    expect(mocks.accountSync).toHaveBeenCalledTimes(1)
  })

  it('剛好滿一頁（100 筆）會再多打一次下一頁，直到不足一頁為止', async () => {
    const fullPage = Array.from({ length: 100 }, (_, i) =>
      accountItem({ client_uuid: `acc-${i}`, id: i, updated_at: '2026-01-01T00:00:00Z' }),
    )
    mocks.accountSync
      .mockResolvedValueOnce(page(fullPage))
      .mockResolvedValueOnce(page([accountItem({ updated_at: '2026-01-06T00:00:00Z' })]))

    await syncFromServer()

    expect(mocks.accountSync).toHaveBeenCalledTimes(2)
    // R-034：第二頁起改用上一頁最後一筆的 (updated_at, id) keyset，page 固定 1
    expect(mocks.accountSync).toHaveBeenNthCalledWith(2, {
      since: '2026-01-01T00:00:00Z',
      after_id: 99,
      page: 1,
      per_page: 100,
    })
  })
})

function budgetItem(
  overrides: Partial<BudgetItem & { deleted_at: string | null }> = {},
): BudgetItem & { deleted_at: string | null } {
  return {
    id: 1,
    client_uuid: 'budget-1',
    name: '本月生活費',
    period_type: 'monthly',
    billing_start_day: 1,
    total_limit_amount: 10000,
    is_active: true,
    items: [{ id: 1, category_id: 10, category: {} as never, limit_amount: 3000 }],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    deleted_at: null,
    ...overrides,
  }
}

describe('toBudgetMirrorRecord / resolveBudgetItems（透過 toBudgetMirrorRecord 間接測試）', () => {
  beforeEach(async () => {
    await offlineDb.financeCategoryMirror.clear()
  })

  it('category_id 反查得到本地分類時，明細正確映射為 categoryClientUuid', async () => {
    await seedCategoryMirror()

    const record = await toBudgetMirrorRecord(budgetItem())

    expect(record.items).toEqual([{ categoryClientUuid: 'cat-1', limitAmount: 3000 }])
  })

  it('category_id 反查不到本地分類時，該筆明細被跳過而不是整包失敗', async () => {
    const record = await toBudgetMirrorRecord(budgetItem())

    expect(record.items).toEqual([])
    expect(record.name).toBe('本月生活費')
  })
})

describe('syncBudgetFromServer', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.budgetSync.mockResolvedValue(mocks.EMPTY_PAGE)
    await offlineDb.financeBudgetMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.syncMeta.clear()
  })

  it('正常同步一頁，寫入本地鏡像與游標', async () => {
    await seedCategoryMirror()
    mocks.budgetSync.mockResolvedValueOnce(
      page([budgetItem({ updated_at: '2026-02-01T00:00:00Z' })]),
    )

    await syncBudgetFromServer()

    expect(await offlineDb.financeBudgetMirror.get('budget-1')).toBeDefined()
    expect((await offlineDb.syncMeta.get('financeBudget'))?.lastSyncedAt).toBe(
      '2026-02-01T00:00:00Z',
    )
  })

  it('deleted_at 非 null 時整列從本地鏡像移除', async () => {
    await offlineDb.financeBudgetMirror.put({
      clientUuid: 'budget-1',
      serverId: 1,
      name: '舊預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: null,
      isActive: true,
      items: [],
      syncStatus: 'synced',
    })
    mocks.budgetSync.mockResolvedValueOnce(
      page([budgetItem({ deleted_at: '2026-02-01T00:00:00Z' })]),
    )

    await syncBudgetFromServer()

    expect(await offlineDb.financeBudgetMirror.get('budget-1')).toBeUndefined()
  })
})

function goalItem(
  overrides: Partial<GoalItem & { deleted_at: string | null }> = {},
): GoalItem & { deleted_at: string | null } {
  return {
    id: 1,
    client_uuid: 'goal-1',
    name: '緊急預備金',
    target_amount: 100000,
    current_amount: 20000,
    linked_account_id: 1,
    linked_account: {} as never,
    target_date: null,
    status: 'active',
    note: null,
    progress_percentage: 20,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    deleted_at: null,
    ...overrides,
  }
}

describe('toGoalMirrorRecord', () => {
  beforeEach(async () => {
    await offlineDb.financeAccountMirror.clear()
  })

  it('linked_account_id 反查得到本地帳戶時正確映射', async () => {
    await seedAccountMirror()

    const record = await toGoalMirrorRecord(goalItem())

    expect(record).toMatchObject({ clientUuid: 'goal-1', linkedAccountClientUuid: 'acc-1' })
  })

  it('linked_account_id 反查不到本地帳戶時回傳 null（防禦性處理）', async () => {
    const record = await toGoalMirrorRecord(goalItem())

    expect(record).toBeNull()
  })
})

describe('syncGoalFromServer', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.goalSync.mockResolvedValue(mocks.EMPTY_PAGE)
    await offlineDb.financeGoalMirror.clear()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.syncMeta.clear()
  })

  it('帳戶已同步時正常寫入本地鏡像與游標', async () => {
    await seedAccountMirror()
    mocks.goalSync.mockResolvedValueOnce(page([goalItem({ updated_at: '2026-02-01T00:00:00Z' })]))

    await syncGoalFromServer()

    expect(await offlineDb.financeGoalMirror.get('goal-1')).toBeDefined()
    expect((await offlineDb.syncMeta.get('financeGoal'))?.lastSyncedAt).toBe('2026-02-01T00:00:00Z')
  })

  it('綁定帳戶尚未同步到本機時整筆略過，整輪視為不完整、拋出 SyncIncompleteError，不推進游標', async () => {
    mocks.goalSync.mockResolvedValueOnce(page([goalItem({ updated_at: '2026-02-01T00:00:00Z' })]))

    await expect(syncGoalFromServer()).rejects.toBeInstanceOf(SyncIncompleteError)

    expect(await offlineDb.financeGoalMirror.get('goal-1')).toBeUndefined()
    expect(await offlineDb.syncMeta.get('financeGoal')).toBeUndefined()
  })

  it('deleted_at 非 null 時整列從本地鏡像移除', async () => {
    await seedAccountMirror()
    await offlineDb.financeGoalMirror.put({
      clientUuid: 'goal-1',
      serverId: 1,
      name: '舊目標',
      targetAmount: 1000,
      linkedAccountClientUuid: 'acc-1',
      targetDate: null,
      note: null,
      status: 'active',
      syncStatus: 'synced',
    })
    mocks.goalSync.mockResolvedValueOnce(page([goalItem({ deleted_at: '2026-02-01T00:00:00Z' })]))

    await syncGoalFromServer()

    expect(await offlineDb.financeGoalMirror.get('goal-1')).toBeUndefined()
  })
})

function transactionItem(
  overrides: Partial<TransactionItem & { deleted_at: string | null }> = {},
): TransactionItem & { deleted_at: string | null } {
  return {
    id: 1,
    client_uuid: 'txn-1',
    account_id: 1,
    account: {} as never,
    category_id: null,
    category: null,
    transaction_type: 'expense',
    amount: 100,
    transaction_at: '2026-01-01T12:00:00Z',
    merchant: null,
    description: null,
    note: null,
    transfer_account_id: null,
    transfer_account: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    deleted_at: null,
    ...overrides,
  }
}

describe('toTransactionMirrorRecord', () => {
  beforeEach(async () => {
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
  })

  it('account_id 反查不到本地帳戶時回傳 null（防禦性處理）', async () => {
    const record = await toTransactionMirrorRecord(transactionItem())

    expect(record).toBeNull()
  })

  it('帳戶存在、category_id／transfer_account_id 皆為 null 時正確映射', async () => {
    await seedAccountMirror()

    const record = await toTransactionMirrorRecord(transactionItem())

    expect(record).toMatchObject({
      clientUuid: 'txn-1',
      accountClientUuid: 'acc-1',
      categoryClientUuid: null,
      transferAccountClientUuid: null,
    })
  })

  it('category_id 有值但本機分類不存在時，categoryClientUuid 退回 null（不影響整筆交易映射）', async () => {
    await seedAccountMirror()

    const record = await toTransactionMirrorRecord(transactionItem({ category_id: 999 }))

    expect(record?.categoryClientUuid).toBeNull()
  })

  it('category_id／transfer_account_id 皆能反查到本機資料時完整映射', async () => {
    await seedAccountMirror()
    await seedCategoryMirror()
    await seedAccountMirror({ clientUuid: 'acc-2', serverId: 2, name: '轉入帳戶' })

    const record = await toTransactionMirrorRecord(
      transactionItem({ category_id: 10, transfer_account_id: 2 }),
    )

    expect(record).toMatchObject({
      categoryClientUuid: 'cat-1',
      transferAccountClientUuid: 'acc-2',
    })
  })
})

describe('syncTransactionFromServer', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.transactionSync.mockResolvedValue(mocks.EMPTY_PAGE)
    await offlineDb.financeTransactionMirror.clear()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.syncMeta.clear()
  })

  it('帳戶已同步時正常寫入本地鏡像與游標', async () => {
    await seedAccountMirror()
    mocks.transactionSync.mockResolvedValueOnce(
      page([transactionItem({ updated_at: '2026-02-01T00:00:00Z' })]),
    )

    await syncTransactionFromServer()

    expect(await offlineDb.financeTransactionMirror.get('txn-1')).toBeDefined()
    expect((await offlineDb.syncMeta.get('financeTransaction'))?.lastSyncedAt).toBe(
      '2026-02-01T00:00:00Z',
    )
  })

  it('涉及的帳戶尚未同步到本機時整筆略過，整輪視為不完整、拋出 SyncIncompleteError，不推進游標', async () => {
    mocks.transactionSync.mockResolvedValueOnce(
      page([transactionItem({ updated_at: '2026-02-01T00:00:00Z' })]),
    )

    await expect(syncTransactionFromServer()).rejects.toBeInstanceOf(SyncIncompleteError)

    expect(await offlineDb.financeTransactionMirror.get('txn-1')).toBeUndefined()
    expect(await offlineDb.syncMeta.get('financeTransaction')).toBeUndefined()
  })

  it('deleted_at 非 null 時整列從本地鏡像移除', async () => {
    await seedAccountMirror()
    await offlineDb.financeTransactionMirror.put({
      clientUuid: 'txn-1',
      serverId: 1,
      accountClientUuid: 'acc-1',
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-01-01T12:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
      syncStatus: 'synced',
    })
    mocks.transactionSync.mockResolvedValueOnce(
      page([transactionItem({ deleted_at: '2026-02-01T00:00:00Z' })]),
    )

    await syncTransactionFromServer()

    expect(await offlineDb.financeTransactionMirror.get('txn-1')).toBeUndefined()
  })
})
