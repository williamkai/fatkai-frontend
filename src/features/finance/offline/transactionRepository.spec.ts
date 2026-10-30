import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import { closeAccount, createAccount, getByClientUuid as getAccount } from './accountRepository'
import {
  createTransaction,
  deleteTransaction,
  getByClientUuid,
  updateTransaction,
} from './transactionRepository'

async function seedAccount(overrides: Partial<Parameters<typeof createAccount>[0]> = {}) {
  return createAccount({
    name: '測試帳戶',
    accountType: 'bank',
    accountNature: 'asset',
    currency: 'TWD',
    initialBalance: 1000,
    note: null,
    creditCardSettings: null,
    ...overrides,
  })
}

describe('transactionRepository', () => {
  beforeEach(async () => {
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
  })

  it('更新金額：負債帳戶欠款已還清時，只檢查合併後的最終欠款（不因中間回滾誤拒）', async () => {
    const card = await seedAccount({
      accountType: 'credit_card',
      accountNature: 'liability',
      initialBalance: 0,
      creditCardSettings: { creditLimit: 10000, billingDay: 1, paymentDueDay: 15 },
    })
    const base = {
      accountClientUuid: card.clientUuid,
      categoryClientUuid: null,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    }
    const expense = await createTransaction({ ...base, transactionType: 'expense', amount: 100 })
    await createTransaction({ ...base, transactionType: 'income', amount: 100 })
    expect((await getAccount(card.clientUuid))?.currentBalance).toBe(0)

    await updateTransaction(expense.clientUuid, { ...expense, amount: 120 })

    // 欠款 0 → 還清後再多刷 20：最終欠 20
    expect((await getAccount(card.clientUuid))?.currentBalance).toBe(20)
  })

  it('income：資產帳戶餘額增加', async () => {
    const account = await seedAccount()
    await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'income',
      amount: 500,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })

    const updated = await getAccount(account.clientUuid)
    expect(updated?.currentBalance).toBe(1500)
  })

  it('expense：資產帳戶餘額減少', async () => {
    const account = await seedAccount()
    await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 300,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })

    const updated = await getAccount(account.clientUuid)
    expect(updated?.currentBalance).toBe(700)
  })

  it('expense：信用卡（負債）帳戶欠款增加，不是減少', async () => {
    const card = await seedAccount({
      accountType: 'credit_card',
      accountNature: 'liability',
      initialBalance: 0,
    })
    await createTransaction({
      accountClientUuid: card.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 800,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: '餐廳',
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })

    const updated = await getAccount(card.clientUuid)
    expect(updated?.currentBalance).toBe(800)
  })

  it('transfer：來源帳戶扣款、目標帳戶入帳，總額不變', async () => {
    const from = await seedAccount({ name: '甲帳戶', initialBalance: 2000 })
    const to = await seedAccount({ name: '乙帳戶', initialBalance: 500 })

    await createTransaction({
      accountClientUuid: from.clientUuid,
      categoryClientUuid: null,
      transactionType: 'transfer',
      amount: 300,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: to.clientUuid,
    })

    const updatedFrom = await getAccount(from.clientUuid)
    const updatedTo = await getAccount(to.clientUuid)
    expect(updatedFrom?.currentBalance).toBe(1700)
    expect(updatedTo?.currentBalance).toBe(800)
  })

  it('transfer：來源與目標帳戶相同時拒絕建立，不異動餘額', async () => {
    const account = await seedAccount()
    await expect(
      createTransaction({
        accountClientUuid: account.clientUuid,
        categoryClientUuid: null,
        transactionType: 'transfer',
        amount: 100,
        transactionAt: '2026-01-01T00:00:00Z',
        merchant: null,
        description: null,
        note: null,
        transferAccountClientUuid: account.clientUuid,
      }),
    ).rejects.toThrow('轉帳來源與目標帳戶不可相同')

    const unchanged = await getAccount(account.clientUuid)
    expect(unchanged?.currentBalance).toBe(1000)
  })

  it('delete：刪除交易會回滾已套用的餘額異動', async () => {
    const account = await seedAccount()
    const tx = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 400,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    expect((await getAccount(account.clientUuid))?.currentBalance).toBe(600)

    await deleteTransaction(tx.clientUuid)

    expect((await getAccount(account.clientUuid))?.currentBalance).toBe(1000)
  })

  it('delete：帳戶已封存時拋出錯誤，不回滾餘額也不刪除交易列', async () => {
    const account = await seedAccount()
    const tx = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 400,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    await closeAccount(account.clientUuid)

    await expect(deleteTransaction(tx.clientUuid)).rejects.toThrow('帳戶已封存，請先重新啟用')

    expect((await getAccount(account.clientUuid))?.currentBalance).toBe(600)
    expect(await getByClientUuid(tx.clientUuid)).not.toBeUndefined()
  })

  it('delete：已經同步過（有 serverId）改標記 pending_delete，回滾餘額但不立即整列刪除', async () => {
    const account = await seedAccount()
    const tx = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 400,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    await offlineDb.financeTransactionMirror.update(tx.clientUuid, {
      serverId: 9,
      syncStatus: 'synced',
    })

    await deleteTransaction(tx.clientUuid)

    expect((await getAccount(account.clientUuid))?.currentBalance).toBe(1000)
    const updated = await getByClientUuid(tx.clientUuid)
    expect(updated?.syncStatus).toBe('pending_delete')
    expect(updated?.serverId).toBe(9)
  })

  it('update：金額變動時先回滾舊值再套用新值，餘額精準對齊新金額', async () => {
    const account = await seedAccount()
    const tx = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 200,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    expect((await getAccount(account.clientUuid))?.currentBalance).toBe(800)

    await updateTransaction(tx.clientUuid, {
      amount: 350,
      transactionAt: tx.transactionAt,
      merchant: tx.merchant,
      description: tx.description,
      note: tx.note,
      categoryClientUuid: tx.categoryClientUuid,
    })

    expect((await getAccount(account.clientUuid))?.currentBalance).toBe(650)
  })

  it('update：新金額會讓負債帳戶欠款低於零而被拒絕時，整筆撤回，餘額與交易都維持原狀', async () => {
    const card = await seedAccount({
      name: '信用卡',
      accountType: 'credit_card',
      accountNature: 'liability',
      initialBalance: 100,
    })
    // 繳款 80：欠款 100 → 20
    const payment = await createTransaction({
      accountClientUuid: card.clientUuid,
      categoryClientUuid: null,
      transactionType: 'income',
      amount: 80,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    expect((await getAccount(card.clientUuid))?.currentBalance).toBe(20)

    // 改成繳 150：欠款會變成 -50，應被拒絕
    await expect(
      updateTransaction(payment.clientUuid, {
        amount: 150,
        transactionAt: payment.transactionAt,
        merchant: null,
        description: null,
        note: null,
        categoryClientUuid: null,
      }),
    ).rejects.toThrow('欠款低於零')

    expect((await getAccount(card.clientUuid))?.currentBalance).toBe(20)
    expect((await getByClientUuid(payment.clientUuid))?.amount).toBe(80)
  })

  it('分類類型必須跟交易類型相符（比照後端 _assert_category_matches_transaction），不符就拒絕且不動餘額', async () => {
    await offlineDb.financeCategoryMirror.clear()
    const categoryBase = {
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
      isSystem: false,
      syncStatus: 'synced' as const,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }
    await offlineDb.financeCategoryMirror.bulkPut([
      {
        ...categoryBase,
        clientUuid: 'cat-expense',
        serverId: 1,
        name: '餐飲',
        categoryType: 'expense',
      },
      {
        ...categoryBase,
        clientUuid: 'cat-income',
        serverId: 2,
        name: '薪資',
        categoryType: 'income',
      },
    ])
    const account = await seedAccount()
    const baseInput = {
      accountClientUuid: account.clientUuid,
      transactionType: 'expense' as const,
      amount: 100,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    }

    await expect(
      createTransaction({ ...baseInput, categoryClientUuid: 'cat-income' }),
    ).rejects.toThrow('分類類型與交易類型不符')
    expect((await getAccount(account.clientUuid))?.currentBalance).toBe(1000)

    const tx = await createTransaction({ ...baseInput, categoryClientUuid: 'cat-expense' })
    await expect(
      updateTransaction(tx.clientUuid, {
        amount: 100,
        transactionAt: tx.transactionAt,
        merchant: null,
        description: null,
        note: null,
        categoryClientUuid: 'cat-income',
      }),
    ).rejects.toThrow('分類類型與交易類型不符')
    expect((await getByClientUuid(tx.clientUuid))?.categoryClientUuid).toBe('cat-expense')
  })

  it('update：金額不變時不重複套用餘額異動', async () => {
    const account = await seedAccount()
    const tx = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 200,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })

    await updateTransaction(tx.clientUuid, {
      amount: 200,
      transactionAt: tx.transactionAt,
      merchant: '改個名字',
      description: tx.description,
      note: tx.note,
      categoryClientUuid: tx.categoryClientUuid,
    })

    expect((await getAccount(account.clientUuid))?.currentBalance).toBe(800)
  })
})
