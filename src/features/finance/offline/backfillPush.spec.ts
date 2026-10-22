import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import { closeAccount, createAccount, getByClientUuid as getAccount } from './accountRepository'
import { backfillPushToServer } from './backfillPush'
import { createBudget } from './budgetRepository'
import { createCategory } from './categoryRepository'
import { createGoal } from './goalRepository'
import { createTransaction } from './transactionRepository'

const mocks = vi.hoisted(() => ({
  accountCreate: vi.fn(),
  budgetCreate: vi.fn(),
  categoryCreate: vi.fn(),
  categoryList: vi.fn(),
  categoryListDefaults: vi.fn(),
  goalCreate: vi.fn(),
  goalUpdate: vi.fn(),
  transactionCreate: vi.fn(),
}))

vi.mock('../api', () => ({
  financeAccountAPI: { create: mocks.accountCreate },
  financeBudgetAPI: { create: mocks.budgetCreate },
  financeCategoryAPI: {
    create: mocks.categoryCreate,
    listAll: mocks.categoryList,
    listDefaults: mocks.categoryListDefaults,
  },
  financeGoalAPI: { create: mocks.goalCreate, update: mocks.goalUpdate },
  financeTransactionAPI: { create: mocks.transactionCreate },
}))

function newAccountInput() {
  return {
    name: '日常帳戶',
    accountType: 'bank' as const,
    accountNature: 'asset' as const,
    currency: 'TWD',
    initialBalance: 1000,
    note: null,
    creditCardSettings: null,
  }
}

/**
 * categoryRepository.listCategories() 在分類表全空時會經 ensureSeeded() 自動種 12 筆預設分類
 * （比照真實 App 行為）。只測帳戶／目標的案例要先塞一筆已同步分類擋掉自動種子，
 * 避免這 12 筆意外被當成「本次要推送」而污染 failed 計數。
 */
async function seedSyncedCategory(): Promise<void> {
  await offlineDb.financeCategoryMirror.put({
    clientUuid: 'seed-category',
    serverId: 1,
    name: '（已同步佔位分類）',
    categoryType: 'expense',
    icon: null,
    color: null,
    isSystem: false,
    syncStatus: 'synced',
    sortOrder: 0,
    parentServerId: null,
    parentClientUuid: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  })
}

function categoryInput(overrides: { name: string; categoryType: 'expense' | 'income' }) {
  return {
    ...overrides,
    icon: null,
    color: null,
    sortOrder: 0,
    parentServerId: null,
    parentClientUuid: null,
  }
}

describe('backfillPushToServer', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.categoryListDefaults.mockResolvedValue({ result: true, data: [] })
    mocks.categoryList.mockResolvedValue({ result: true, data: { items: [] } })
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
    await offlineDb.financeGoalMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
  })

  it('依 FK 相依順序推送：分類/帳戶完成後才有 serverId 可供預算/目標引用', async () => {
    const category = await createCategory(categoryInput({ name: '餐飲', categoryType: 'expense' }))
    const account = await createAccount(newAccountInput())
    await createBudget({
      name: '每月生活預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: null,
      isActive: true,
      items: [{ categoryClientUuid: category.clientUuid, limitAmount: 1000 }],
    })
    await createGoal({
      name: '旅遊基金',
      targetAmount: 100000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })

    mocks.categoryCreate.mockResolvedValue({ result: true, data: { id: 501 } })
    mocks.accountCreate.mockResolvedValue({ result: true, data: { id: 601 } })
    mocks.budgetCreate.mockResolvedValue({ result: true, data: { id: 701 } })
    mocks.goalCreate.mockResolvedValue({ result: true, data: { id: 801 } })

    const result = await backfillPushToServer()

    expect(result.pushedCategories).toBe(1)
    expect(result.pushedAccounts).toBe(1)
    expect(result.pushedBudgets).toBe(1)
    expect(result.pushedGoals).toBe(1)
    expect(result.failed).toBe(0)
    expect(mocks.budgetCreate).toHaveBeenCalledWith(
      expect.objectContaining({ items: [{ category_id: 501, limit_amount: '1000' }] }),
    )
    expect(mocks.goalCreate).toHaveBeenCalledWith(
      expect.objectContaining({ linked_account_id: 601, client_uuid: expect.any(String) }),
    )
  })

  it('回填非預設排序的分類時保留 sort_order', async () => {
    await createCategory({
      ...categoryInput({ name: '餐飲', categoryType: 'expense' }),
      sortOrder: 7,
    })
    mocks.categoryCreate.mockResolvedValue({ result: true, data: { id: 501 } })

    await backfillPushToServer()

    expect(mocks.categoryCreate).toHaveBeenCalledWith(expect.objectContaining({ sort_order: 7 }))
  })

  it('分類推送失敗時，引用該分類的預算查不到 serverId，整筆算 failed 且不呼叫 create', async () => {
    const category = await createCategory(categoryInput({ name: '餐飲', categoryType: 'expense' }))
    await createBudget({
      name: '每月生活預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: null,
      isActive: true,
      items: [{ categoryClientUuid: category.clientUuid, limitAmount: 1000 }],
    })
    mocks.categoryCreate.mockResolvedValue({ result: false, message: 'boom' })

    const result = await backfillPushToServer()

    expect(result.pushedCategories).toBe(0)
    expect(result.pushedBudgets).toBe(0)
    expect(result.failed).toBe(2) // 分類本身 1 筆 + 引用它的預算 1 筆
    expect(mocks.budgetCreate).not.toHaveBeenCalled()
  })

  it('M-011：交易引用的分類回填失敗時，交易算 failed 且不送出（不可變成無分類交易）', async () => {
    const category = await createCategory(categoryInput({ name: '餐飲', categoryType: 'expense' }))
    const account = await createAccount(newAccountInput())
    await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: category.clientUuid,
      transactionType: 'expense',
      amount: 120,
      transactionAt: '2026-08-01T04:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    mocks.categoryCreate.mockResolvedValue({ result: false, message: 'boom' })
    mocks.accountCreate.mockResolvedValue({ result: true, data: { id: 601 } })

    const result = await backfillPushToServer()

    expect(mocks.transactionCreate).not.toHaveBeenCalled()
    expect(result.pushedTransactions).toBe(0)
    expect(result.failed).toBe(2) // 分類本身 1 筆 + 引用它的交易 1 筆
    const [tx] = await offlineDb.financeTransactionMirror.toArray()
    expect(tx?.syncStatus).toBe('pending_create')
    expect(tx?.serverId).toBeNull()
  })

  it('M-011：沒有分類的交易（categoryClientUuid 為 null）照常送出且不帶 category_id', async () => {
    const account = await createAccount(newAccountInput())
    await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'adjustment_add',
      amount: 50,
      transactionAt: '2026-08-01T04:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    mocks.accountCreate.mockResolvedValue({ result: true, data: { id: 601 } })
    mocks.transactionCreate.mockResolvedValue({ result: true, data: { id: 901 } })

    const result = await backfillPushToServer()

    expect(result.pushedTransactions).toBe(1)
    expect(mocks.transactionCreate).toHaveBeenCalledWith(
      expect.objectContaining({ category_id: undefined, account_id: 601 }),
    )
  })

  it('M-012：已封存目標的補 PATCH 回 result:false 時算 failed，不標成已同步', async () => {
    const account = await createAccount(newAccountInput())
    const goal = await createGoal({
      name: '舊目標',
      targetAmount: 1000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    await offlineDb.financeGoalMirror.update(goal.clientUuid, { status: 'archived' })
    mocks.accountCreate.mockResolvedValue({ result: true, data: { id: 601 } })
    mocks.goalCreate.mockResolvedValue({ result: true, data: { id: 801 } })
    mocks.goalUpdate.mockResolvedValue({ result: false, message: 'boom' })

    const result = await backfillPushToServer()

    expect(result.pushedGoals).toBe(0)
    expect(mocks.goalUpdate).toHaveBeenCalledWith(801, { status: 'archived' })
    expect((await offlineDb.financeGoalMirror.get(goal.clientUuid))?.syncStatus).toBe(
      'pending_create',
    )
  })

  it('已推送過（serverId 已存在）的紀錄直接略過，不重複建立', async () => {
    const category = await createCategory(categoryInput({ name: '餐飲', categoryType: 'expense' }))
    await offlineDb.financeCategoryMirror.update(category.clientUuid, {
      serverId: 999,
      syncStatus: 'synced',
    })

    await backfillPushToServer()

    expect(mocks.categoryCreate).not.toHaveBeenCalled()
  })

  it('本機分類名稱＋類型跟系統分類對得上時，改指向系統分類 id，不重複建立個人分類（保險網）', async () => {
    // 模擬「使用者第一次用 Finance 剛好離線」情境：ensureSeeded 退回內建清單，
    // 本機留下一筆 serverId=null 的「餐飲」，之後回填時要能跟系統分類收斂成同一筆。
    const category = await createCategory(categoryInput({ name: '餐飲', categoryType: 'expense' }))
    mocks.categoryListDefaults.mockResolvedValue({
      result: true,
      data: [
        {
          id: 42,
          name: '餐飲',
          category_type: 'expense',
          icon: '🍜',
          color: '#FF7043',
          sort_order: 0,
          parent_id: null,
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
        },
      ],
    })

    const result = await backfillPushToServer()

    expect(mocks.categoryCreate).not.toHaveBeenCalled()
    const stored = await offlineDb.financeCategoryMirror.get(category.clientUuid)
    expect(stored).toMatchObject({ serverId: 42, isSystem: true, syncStatus: 'synced' })
    expect(result.failed).toBe(0)
  })

  it('系統分類清單抓取失敗時，不中斷回填，維持原本「當成新個人分類」的邏輯', async () => {
    await createCategory(categoryInput({ name: '餐飲', categoryType: 'expense' }))
    mocks.categoryListDefaults.mockRejectedValue(new Error('network down'))
    mocks.categoryCreate.mockResolvedValue({ result: true, data: { id: 55 } })

    const result = await backfillPushToServer()

    expect(mocks.categoryCreate).toHaveBeenCalled()
    expect(result.pushedCategories).toBe(1)
    expect(result.failed).toBe(0)
  })

  it('M-019：自訂子分類與系統 root 同類型同名時不可併進系統分類，仍以父層建立子分類', async () => {
    const parent = await createCategory(categoryInput({ name: '孝親費', categoryType: 'expense' }))
    const child = await createCategory({
      ...categoryInput({ name: '餐飲', categoryType: 'expense' }),
      parentClientUuid: parent.clientUuid,
    })
    mocks.categoryListDefaults.mockResolvedValue({
      result: true,
      data: [
        {
          id: 42,
          name: '餐飲',
          category_type: 'expense',
          icon: '🍜',
          color: '#FF7043',
          sort_order: 0,
          parent_id: null,
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
        },
      ],
    })
    mocks.categoryCreate
      .mockResolvedValueOnce({ result: true, data: { id: 501 } }) // 父分類「孝親費」
      .mockResolvedValueOnce({ result: true, data: { id: 502 } }) // 子分類「餐飲」

    const result = await backfillPushToServer()

    expect(mocks.categoryCreate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ name: '餐飲', parent_id: 501 }),
    )
    const stored = await offlineDb.financeCategoryMirror.get(child.clientUuid)
    expect(stored).toMatchObject({ serverId: 502, isSystem: false })
    expect(result.failed).toBe(0)
  })

  it('父分類先於子分類推送，子分類建立時會帶上父分類真正的伺服器 id（parent_id）', async () => {
    const parent = await createCategory(categoryInput({ name: '孝親費', categoryType: 'expense' }))
    await createCategory({
      name: '父親節禮物',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: parent.clientUuid,
    })
    mocks.categoryCreate
      .mockResolvedValueOnce({ result: true, data: { id: 501 } }) // 父分類「孝親費」
      .mockResolvedValueOnce({ result: true, data: { id: 502 } }) // 子分類「父親節禮物」

    const result = await backfillPushToServer()

    expect(result.pushedCategories).toBe(2)
    expect(result.failed).toBe(0)
    expect(mocks.categoryCreate).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ name: '孝親費', parent_id: undefined }),
    )
    expect(mocks.categoryCreate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ name: '父親節禮物', parent_id: 501 }),
    )
  })

  it('本機分類撞到伺服器既有同名同類型同父分類的分類時，直接重用既有 id 不重複建立（父/子分類皆適用）', async () => {
    const parent = await createCategory(categoryInput({ name: '孝親費', categoryType: 'expense' }))
    await createCategory({
      name: '父親節禮物',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: parent.clientUuid,
    })
    mocks.categoryList.mockResolvedValue({
      result: true,
      data: {
        items: [
          { id: 900, name: '孝親費', category_type: 'expense', parent_id: null },
          { id: 901, name: '父親節禮物', category_type: 'expense', parent_id: 900 },
        ],
      },
    })

    const result = await backfillPushToServer()

    expect(mocks.categoryCreate).not.toHaveBeenCalled()
    expect(result.pushedCategories).toBe(0)
    expect(result.failed).toBe(0)
    expect((await offlineDb.financeCategoryMirror.get(parent.clientUuid))?.serverId).toBe(900)
    const allRecords = await offlineDb.financeCategoryMirror.toArray()
    const childRecord = allRecords.find((r) => r.name === '父親節禮物')
    expect(childRecord?.serverId).toBe(901)
  })

  it('父分類推送失敗時，子分類沒有正確的 parent 可掛，一併算失敗且不呼叫 create', async () => {
    const parent = await createCategory(categoryInput({ name: '孝親費', categoryType: 'expense' }))
    await createCategory({
      name: '父親節禮物',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: parent.clientUuid,
    })
    mocks.categoryCreate.mockResolvedValueOnce({ result: false, message: 'boom' })

    const result = await backfillPushToServer()

    expect(mocks.categoryCreate).toHaveBeenCalledTimes(1) // 只呼叫了父分類那次
    expect(result.pushedCategories).toBe(0)
    expect(result.failed).toBe(2) // 父分類本身 1 筆 + 子分類 1 筆
  })

  it('本機已封存的目標，建立後補一次 PATCH 設回 archived，避免回填悄悄復活', async () => {
    await seedSyncedCategory()
    const account = await createAccount(newAccountInput())
    mocks.accountCreate.mockResolvedValue({ result: true, data: { id: 601 } })
    const goal = await createGoal({
      name: '舊目標',
      targetAmount: 1000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    await offlineDb.financeGoalMirror.update(goal.clientUuid, { status: 'archived' })
    mocks.goalCreate.mockResolvedValue({ result: true, data: { id: 801 } })
    mocks.goalUpdate.mockResolvedValue({ result: true, data: { id: 801 } })

    await backfillPushToServer()

    expect(mocks.goalUpdate).toHaveBeenCalledWith(801, { status: 'archived' })
  })

  it('本機已封存、從未同步過的帳戶：回填建立後保留待封存狀態，交給後續推送呼叫 /close', async () => {
    await seedSyncedCategory()
    const account = await createAccount(newAccountInput())
    await closeAccount(account.clientUuid)
    mocks.accountCreate.mockResolvedValue({ result: true, data: { id: 11 } })

    await backfillPushToServer()

    expect(await getAccount(account.clientUuid)).toMatchObject({
      serverId: 11,
      isClosed: true,
      syncStatus: 'pending_update',
      pendingClosedAction: 'close',
    })
  })

  it('連結帳戶推送失敗時，目標查不到 serverId，整筆算 failed 且不呼叫 create', async () => {
    await seedSyncedCategory()
    const account = await createAccount(newAccountInput())
    await createGoal({
      name: '旅遊基金',
      targetAmount: 100000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    mocks.accountCreate.mockResolvedValue({ result: false, message: 'boom' })

    const result = await backfillPushToServer()

    expect(result.pushedAccounts).toBe(0)
    expect(result.pushedGoals).toBe(0)
    expect(result.failed).toBe(2) // 帳戶本身 1 筆 + 引用它的目標 1 筆
    expect(mocks.goalCreate).not.toHaveBeenCalled()
  })
})
