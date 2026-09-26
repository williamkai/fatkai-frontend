import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useFinanceBudgetSync, type UseFinanceBudgetSyncReturn } from './useFinanceBudgetSync'

const mocks = vi.hoisted(() => ({
  listPending: vi.fn(),
  setStatus: vi.fn(),
  pushAllPendingFinance: vi.fn(),
  syncBudgetFromServer: vi.fn(),
}))

const isLocalOnlyRef: Ref<boolean> = ref(false)

vi.mock('./useFinanceAccessMode', () => ({
  useFinanceAccessMode: () => ({ isLocalOnly: isLocalOnlyRef }),
}))

vi.mock('../offline/budgetRepository', () => ({
  listPending: mocks.listPending,
  setStatus: mocks.setStatus,
}))

vi.mock('../offline/pushQueue', () => ({
  pushAllPendingFinance: mocks.pushAllPendingFinance,
}))

vi.mock('../offline/pullSync', () => ({
  syncBudgetFromServer: mocks.syncBudgetFromServer,
}))

interface Mounted {
  state: UseFinanceBudgetSyncReturn
  unmount: () => void
}

function mountSync(): Mounted {
  let captured: UseFinanceBudgetSyncReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFinanceBudgetSync()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useFinanceBudgetSync did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useFinanceBudgetSync（薄封裝，接對 budgetRepository／pushAllPendingFinance／syncBudgetFromServer，L-OPS-03 迴歸測試）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isLocalOnlyRef.value = false
    mocks.listPending.mockResolvedValue([])
    mocks.pushAllPendingFinance.mockResolvedValue({ networkDown: false })
    mocks.syncBudgetFromServer.mockResolvedValue(undefined)
  })

  it('掛載時呼叫 budgetRepository.listPending() 載入待送出草稿', async () => {
    mountSync()
    await flushPromises()

    expect(mocks.listPending).toHaveBeenCalledTimes(1)
  })

  it('syncNow() 依序呼叫 pushAllPendingFinance() 與 syncBudgetFromServer()（push 整個 finance 以確保跨子項目的送出順序，pull 預算專屬）', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    vi.clearAllMocks()
    mocks.pushAllPendingFinance.mockResolvedValue({ networkDown: false })

    await state.syncNow()

    expect(mocks.pushAllPendingFinance).toHaveBeenCalledTimes(1)
    expect(mocks.syncBudgetFromServer).toHaveBeenCalledTimes(1)
    unmount()
  })
})
