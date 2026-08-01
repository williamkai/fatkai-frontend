import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/core/offline/db'
import { createAccount } from './accountRepository'
import { backfillPushToServer } from './backfillPush'
import { createBudget } from './budgetRepository'
import { createCategory } from './categoryRepository'
import { createGoal } from './goalRepository'

const mocks = vi.hoisted(() => ({
  accountCreate: vi.fn(),
  budgetCreate: vi.fn(),
  categoryCreate: vi.fn(),
  goalCreate: vi.fn(),
  goalUpdate: vi.fn(),
  transactionCreate: vi.fn(),
}))

vi.mock('../api', () => ({
  financeAccountAPI: { create: mocks.accountCreate },
  financeBudgetAPI: { create: mocks.budgetCreate },
  financeCategoryAPI: { create: mocks.categoryCreate },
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
  })
}

describe('backfillPushToServer', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
    await offlineDb.financeGoalMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
  })

  it('依 FK 相依順序推送：分類/帳戶完成後才有 serverId 可供預算/目標引用', async () => {
    const category = await createCategory({
      name: '餐飲',
      categoryType: 'expense',
      icon: null,
      color: null,
    })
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
      expect.objectContaining({ linked_account_id: 601 }),
    )
  })

  it('分類推送失敗時，引用該分類的預算查不到 serverId，整筆算 failed 且不呼叫 create', async () => {
    const category = await createCategory({
      name: '餐飲',
      categoryType: 'expense',
      icon: null,
      color: null,
    })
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

  it('已推送過（serverId 已存在）的紀錄直接略過，不重複建立', async () => {
    const category = await createCategory({
      name: '餐飲',
      categoryType: 'expense',
      icon: null,
      color: null,
    })
    await offlineDb.financeCategoryMirror.update(category.clientUuid, {
      serverId: 999,
      syncStatus: 'synced',
    })

    await backfillPushToServer()

    expect(mocks.categoryCreate).not.toHaveBeenCalled()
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
