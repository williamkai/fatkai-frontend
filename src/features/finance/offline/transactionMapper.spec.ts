import { describe, expect, it, vi } from 'vitest'
import { mirrorTransactionsToItems } from './transactionMapper'
import type {
  FinanceAccountMirrorRecord,
  FinanceCategoryMirrorRecord,
  FinanceTransactionMirrorRecord,
} from './types'

const calls = vi.hoisted(() => ({ account: vi.fn(), category: vi.fn() }))
vi.mock('./accountRepository', () => ({ getByClientUuid: calls.account }))
vi.mock('./categoryRepository', () => ({ getByClientUuid: calls.category }))

const account: FinanceAccountMirrorRecord = {
  clientUuid: 'account',
  serverId: 1,
  name: '現金',
  accountType: 'cash',
  accountNature: 'asset',
  currency: 'TWD',
  initialBalance: 0,
  currentBalance: 0,
  note: null,
  creditCardSettings: null,
  isClosed: false,
  syncStatus: 'synced',
}
const category: FinanceCategoryMirrorRecord = {
  clientUuid: 'category',
  serverId: 1,
  name: '餐飲',
  categoryType: 'expense',
  icon: null,
  color: null,
  sortOrder: 0,
  parentServerId: null,
  parentClientUuid: null,
  isSystem: false,
  syncStatus: 'synced',
  createdAt: '',
  updatedAt: '',
}
const transaction: FinanceTransactionMirrorRecord = {
  clientUuid: 'tx',
  serverId: 1,
  accountClientUuid: 'account',
  categoryClientUuid: 'category',
  transactionType: 'expense',
  amount: 20,
  transactionAt: '2026-10-12T00:00:00Z',
  merchant: null,
  description: null,
  note: null,
  transferAccountClientUuid: 'account',
  syncStatus: 'synced',
}

describe('交易鏡像批次映射', () => {
  it('重複關聯共用批次快照，不逐筆重新查 IndexedDB', async () => {
    const items = await mirrorTransactionsToItems(
      [transaction, { ...transaction, clientUuid: 'tx-2' }],
      [account],
      [category],
    )
    expect(items).toHaveLength(2)
    expect(items[0]?.account.name).toBe('現金')
    expect(items[0]?.category?.name).toBe('餐飲')
    expect(items[0]?.transfer_account?.name).toBe('現金')
    expect(calls.account).not.toHaveBeenCalled()
    expect(calls.category).not.toHaveBeenCalled()
  })

  it.each([
    ['pending_create', 'pending'],
    ['pending_update', 'pending'],
    ['blocked', 'blocked'],
    ['synced', undefined],
  ] as const)('syncStatus %s 對應 local_sync_state %s', async (syncStatus, expected) => {
    const [item] = await mirrorTransactionsToItems(
      [{ ...transaction, syncStatus }],
      [account],
      [category],
    )
    expect(item?.local_sync_state).toBe(expected)
  })
})
