import { describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import type { ModuleSyncEntry } from '@/offline/sync/syncOrchestrator'

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
  push: vi.fn(),
  repair: vi.fn(),
  pulls: [vi.fn(), vi.fn(), vi.fn(), vi.fn(), vi.fn()],
  pending: [vi.fn(), vi.fn(), vi.fn(), vi.fn(), vi.fn()],
}))
vi.mock('@/offline/sync/syncOrchestrator', () => ({ registerModuleSync: mocks.register }))
vi.mock('./accountRepository', () => ({ listPending: mocks.pending[0] }))
vi.mock('./categoryRepository', () => ({ listPending: mocks.pending[1] }))
vi.mock('./budgetRepository', () => ({ listPending: mocks.pending[2] }))
vi.mock('./goalRepository', () => ({ listPending: mocks.pending[3] }))
vi.mock('./transactionRepository', () => ({ listPending: mocks.pending[4] }))
vi.mock('./pushQueue', () => ({ pushAllPendingFinance: mocks.push }))
vi.mock('./pullSync', () => ({
  SYNC_MODULE_KEY: 'financeAccount',
  SYNC_MODULE_KEY_CATEGORY: 'financeCategory',
  SYNC_MODULE_KEY_BUDGET: 'financeBudget',
  SYNC_MODULE_KEY_GOAL: 'financeGoal',
  SYNC_MODULE_KEY_TRANSACTION: 'financeTransaction',
  ensureCategoryLinksRepaired: mocks.repair,
  syncFromServer: mocks.pulls[0],
  syncCategoryFromServer: mocks.pulls[1],
  syncBudgetFromServer: mocks.pulls[2],
  syncGoalFromServer: mocks.pulls[3],
  syncTransactionFromServer: mocks.pulls[4],
}))
import './registerSync'

describe('finance registerSync', () => {
  it('註冊財務五個子資源，保留 FK 順序與修復及完整重拉能力', async () => {
    expect(mocks.register).toHaveBeenCalledOnce()
    const [code, entry] = mocks.register.mock.calls[0]! as [SystemModuleCode, ModuleSyncEntry]
    expect(code).toBe(SystemModuleCode.FINANCE)
    expect(entry.pushPending).toBe(mocks.push)
    expect(entry.ensureRepaired).toBe(mocks.repair)
    expect(entry.requiresPwaStandalone).toBe(true)
    expect(entry.subs.map((sub) => sub.subResourceKey)).toEqual([
      'account',
      'category',
      'budget',
      'goal',
      'transaction',
    ])
    expect(entry.subs.map((sub) => sub.metaKey)).toEqual([
      'financeAccount',
      'financeCategory',
      'financeBudget',
      'financeGoal',
      'financeTransaction',
    ])
    for (const [index, sub] of entry.subs.entries()) {
      expect(sub.listPending).toBe(mocks.pending[index])
      expect(sub.syncFromServer).toBe(mocks.pulls[index])
      await sub.runFullResync()
      expect(mocks.pulls[index]).toHaveBeenCalledWith({ forceFull: true })
    }
  })
})
