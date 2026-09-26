import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useFinanceManualSync, type FinanceManualSyncEntry } from './useFinanceManualSync'

const mocks = vi.hoisted(() => ({
  pushAllPendingFinance: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

vi.mock('../offline/pushQueue', () => ({
  pushAllPendingFinance: mocks.pushAllPendingFinance,
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

function createEntry(name: string, calls: string[], isOnline = true): FinanceManualSyncEntry {
  return {
    isOnline: ref(isOnline),
    isSyncing: ref(false),
    refreshDrafts: vi.fn(async () => {
      calls.push(`${name}-refresh`)
    }),
    syncFromServerOnly: vi.fn(async () => {
      calls.push(name)
    }),
  }
}

describe('useFinanceManualSync', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('只 push 一次，再依傳入順序 pull 五個 Finance 子項目', async () => {
    const calls: string[] = []
    mocks.pushAllPendingFinance.mockImplementation(async () => {
      calls.push('push')
      return { networkDown: false }
    })
    const entries = ['account', 'category', 'budget', 'goal', 'transaction'].map((name) =>
      createEntry(name, calls),
    )

    await useFinanceManualSync(entries, ref(true)).syncNow()

    expect(calls).toEqual(['push', 'account', 'category', 'budget', 'goal', 'transaction'])
    expect(mocks.pushAllPendingFinance).toHaveBeenCalledTimes(1)
  })

  it('整批 push 遇到斷線時不 pull 任一子項目', async () => {
    mocks.pushAllPendingFinance.mockResolvedValue({ networkDown: true })
    const calls: string[] = []
    const entries = [createEntry('account', calls), createEntry('category', calls)]

    await useFinanceManualSync(entries, ref(true)).syncNow()

    expect(calls).toEqual(['account-refresh', 'category-refresh'])
    expect(entries[0]?.syncFromServerOnly).not.toHaveBeenCalled()
    expect(entries[1]?.syncFromServerOnly).not.toHaveBeenCalled()
  })

  it('同步未啟用或任一子項目離線時不開始同步', async () => {
    const entries = [createEntry('account', []), createEntry('category', [], false)]

    await useFinanceManualSync(entries, ref(true)).syncNow()

    expect(mocks.pushAllPendingFinance).not.toHaveBeenCalled()
    expect(entries[0]?.syncFromServerOnly).not.toHaveBeenCalled()
  })
})
