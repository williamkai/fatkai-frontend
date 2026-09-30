import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useFinanceManualSync, type FinanceManualSyncEntry } from './useFinanceManualSync'

const mocks = vi.hoisted(() => ({
  pushAllPendingFinance: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: { warning: mocks.warning },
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

  it('M-008：有異動未送達（被拒絕／被擋下）時顯示說明，仍繼續 pull', async () => {
    mocks.pushAllPendingFinance.mockResolvedValue({
      networkDown: false,
      undelivered: 2,
      notice: '有 2 筆異動未能送達伺服器（被伺服器拒絕或被擋下），請到對應頁面查看待同步項目',
    })
    const calls: string[] = []
    const entries = [createEntry('account', calls)]

    await useFinanceManualSync(entries, ref(true)).syncNow()

    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('有 2 筆異動未能送達伺服器'))
    expect(calls).toEqual(['account'])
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
