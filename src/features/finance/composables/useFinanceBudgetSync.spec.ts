import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useFinanceBudgetSync, type UseFinanceBudgetSyncReturn } from './useFinanceBudgetSync'

const mocks = vi.hoisted(() => ({
  listPending: vi.fn(),
  setStatus: vi.fn(),
  pushAllPendingBudgets: vi.fn(),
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
  pushAllPendingBudgets: mocks.pushAllPendingBudgets,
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

describe('useFinanceBudgetSync（薄封裝，接對 budgetRepository／pushAllPendingBudgets／syncBudgetFromServer，L-OPS-03 迴歸測試）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isLocalOnlyRef.value = false
    mocks.listPending.mockResolvedValue([])
    mocks.pushAllPendingBudgets.mockResolvedValue({ networkDown: false })
    mocks.syncBudgetFromServer.mockResolvedValue(undefined)
  })

  it('掛載時呼叫 budgetRepository.listPending() 載入待送出草稿', async () => {
    mountSync()
    await flushPromises()

    expect(mocks.listPending).toHaveBeenCalledTimes(1)
  })

  it('syncNow() 依序呼叫 pushAllPendingBudgets() 與 syncBudgetFromServer()（預算專屬的 push/pull 函式）', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    vi.clearAllMocks()
    mocks.pushAllPendingBudgets.mockResolvedValue({ networkDown: false })

    await state.syncNow()

    expect(mocks.pushAllPendingBudgets).toHaveBeenCalledTimes(1)
    expect(mocks.syncBudgetFromServer).toHaveBeenCalledTimes(1)
    unmount()
  })
})
