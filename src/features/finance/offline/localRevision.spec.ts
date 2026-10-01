import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import { offlineDb } from '@/offline/storage/db'
import {
  closeAccount,
  createAccount,
  markSyncedIfUnchanged as markAccountSynced,
  reactivateAccount,
  updateAccount,
} from './accountRepository'
import {
  createBudget,
  deleteBudget,
  markSyncedIfUnchanged as markBudgetSynced,
  updateBudget,
} from './budgetRepository'
import {
  createCategory,
  deleteCategory,
  markSyncedIfUnchanged as markCategorySynced,
  updateCategory,
} from './categoryRepository'
import {
  createGoal,
  deleteGoal,
  markSyncedIfUnchanged as markGoalSynced,
  updateGoal,
} from './goalRepository'
import {
  createTransaction,
  deleteTransaction,
  markSyncedIfUnchanged as markTransactionSynced,
  updateTransaction,
} from './transactionRepository'

/**
 * M-013：Finance 五個子資源的 localRevision。使用者意圖造成的本機寫入（建立／編輯／刪除／封存）各使版本 +1，
 * 推送成功時以「送出當下的草稿」做 compare-and-set：版本已前進就只帶入 serverId，保留較新的本機內容。
 */
describe('Finance localRevision compare-and-set', () => {
  beforeEach(async () => {
    await Promise.all([
      offlineDb.financeAccountMirror.clear(),
      offlineDb.financeCategoryMirror.clear(),
      offlineDb.financeBudgetMirror.clear(),
      offlineDb.financeGoalMirror.clear(),
      offlineDb.financeTransactionMirror.clear(),
    ])
  })

  describe('Account', () => {
    const input = {
      name: '日常帳戶',
      accountType: 'bank' as const,
      accountNature: 'asset' as const,
      currency: 'TWD',
      initialBalance: 100,
      note: null,
      creditCardSettings: null,
    }

    it('建立、改名、封存、重新啟用各 +1；推送期間又改名時只帶入 serverId 並回到 pending_update', async () => {
      const draft = await createAccount(input)
      expect(draft.localRevision).toBe(1)
      await updateAccount(draft.clientUuid, { name: '推送中改的名字' })

      const outcome = await markAccountSynced(draft, 55)

      expect(outcome).toBe('superseded')
      expect(await offlineDb.financeAccountMirror.get(draft.clientUuid)).toMatchObject({
        serverId: 55,
        name: '推送中改的名字',
        syncStatus: 'pending_update',
        localRevision: 2,
      })
      await closeAccount(draft.clientUuid)
      expect((await offlineDb.financeAccountMirror.get(draft.clientUuid))?.localRevision).toBe(3)
      await reactivateAccount(draft.clientUuid)
      expect((await offlineDb.financeAccountMirror.get(draft.clientUuid))?.localRevision).toBe(4)
    })

    it('版本未變：標成 synced 並清掉待送出的封存動作', async () => {
      const draft = await createAccount(input)

      expect(await markAccountSynced(draft, 55)).toBe('applied')

      expect(await offlineDb.financeAccountMirror.get(draft.clientUuid)).toMatchObject({
        serverId: 55,
        syncStatus: 'synced',
        pendingClosedAction: null,
      })
    })
  })

  describe('Category', () => {
    const input = {
      name: '餐飲',
      categoryType: 'expense' as const,
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    }
    const server = (serverId: number) => ({
      serverId,
      sortOrder: 0,
      parentServerId: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    })

    it('建立、改名、刪除各 +1；推送期間又改名時保留較新名稱', async () => {
      const draft = await createCategory(input)
      expect(draft.localRevision).toBe(1)
      await updateCategory(draft.clientUuid, { name: '推送中改名' })

      expect(await markCategorySynced(draft, server(9))).toBe('superseded')

      expect(await offlineDb.financeCategoryMirror.get(draft.clientUuid)).toMatchObject({
        serverId: 9,
        name: '推送中改名',
        syncStatus: 'pending_update',
      })
      await deleteCategory(draft.clientUuid)
      expect(await offlineDb.financeCategoryMirror.get(draft.clientUuid)).toMatchObject({
        syncStatus: 'pending_delete',
        localRevision: 3,
      })
    })

    it('推送 pending_update 期間使用者刪除：成功回應不把它標回 synced，刪除意圖保留', async () => {
      const draft = await createCategory(input)
      await offlineDb.financeCategoryMirror.update(draft.clientUuid, {
        serverId: 9,
        syncStatus: 'pending_update',
      })
      const pushed = (await offlineDb.financeCategoryMirror.get(draft.clientUuid))!
      await deleteCategory(draft.clientUuid)

      expect(await markCategorySynced(pushed, server(9))).toBe('superseded')

      expect((await offlineDb.financeCategoryMirror.get(draft.clientUuid))?.syncStatus).toBe(
        'pending_delete',
      )
    })
  })

  describe('Budget', () => {
    const input = {
      name: '月預算',
      periodType: 'monthly' as const,
      billingStartDay: 1,
      totalLimitAmount: 1000,
      isActive: true,
      items: [],
    }

    it('建立、編輯、刪除各 +1；推送期間又編輯時保留較新內容', async () => {
      const draft = await createBudget(input)
      expect(draft.localRevision).toBe(1)
      await updateBudget(draft.clientUuid, { name: '推送中改名' })

      expect(await markBudgetSynced(draft, 4)).toBe('superseded')

      expect(await offlineDb.financeBudgetMirror.get(draft.clientUuid)).toMatchObject({
        serverId: 4,
        name: '推送中改名',
        syncStatus: 'pending_update',
      })
      await deleteBudget(draft.clientUuid)
      expect((await offlineDb.financeBudgetMirror.get(draft.clientUuid))?.localRevision).toBe(3)
    })
  })

  describe('Goal', () => {
    const input = {
      name: '旅遊基金',
      targetAmount: 1000,
      linkedAccountClientUuid: 'account-a',
      targetDate: null,
      note: null,
    }

    it('建立、編輯、刪除各 +1；推送期間又編輯時保留較新內容', async () => {
      const draft = await createGoal(input)
      expect(draft.localRevision).toBe(1)
      await updateGoal(draft.clientUuid, { name: '推送中改名' })

      expect(await markGoalSynced(draft, 6)).toBe('superseded')

      expect(await offlineDb.financeGoalMirror.get(draft.clientUuid)).toMatchObject({
        serverId: 6,
        name: '推送中改名',
        syncStatus: 'pending_update',
      })
      await deleteGoal(draft.clientUuid)
      expect((await offlineDb.financeGoalMirror.get(draft.clientUuid))?.localRevision).toBe(3)
    })
  })

  describe('Transaction', () => {
    async function seedAccount(): Promise<string> {
      const account = await createAccount({
        name: '帳戶',
        accountType: 'bank',
        accountNature: 'asset',
        currency: 'TWD',
        initialBalance: 100,
        note: null,
        creditCardSettings: null,
      })
      return account.clientUuid
    }
    const tx = (accountClientUuid: string) => ({
      accountClientUuid,
      categoryClientUuid: null,
      transactionType: 'expense' as const,
      amount: 10,
      transactionAt: '2026-07-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })

    it('建立、編輯、刪除各 +1；推送期間又改金額時只帶入 serverId，保留較新金額', async () => {
      const draft = await createTransaction(tx(await seedAccount()))
      expect(draft.localRevision).toBe(1)
      await updateTransaction(draft.clientUuid, {
        amount: 25,
        transactionAt: draft.transactionAt,
        merchant: null,
        description: null,
        note: null,
        categoryClientUuid: null,
      })

      expect(await markTransactionSynced(draft, 12)).toBe('superseded')

      expect(await offlineDb.financeTransactionMirror.get(draft.clientUuid)).toMatchObject({
        serverId: 12,
        amount: 25,
        syncStatus: 'pending_update',
      })
      await deleteTransaction(draft.clientUuid)
      expect((await offlineDb.financeTransactionMirror.get(draft.clientUuid))?.localRevision).toBe(
        3,
      )
    })
  })
})
