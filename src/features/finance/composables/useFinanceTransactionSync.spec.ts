import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  useFinanceTransactionSync,
  type UseFinanceTransactionSyncReturn,
} from './useFinanceTransactionSync'

const mocks = vi.hoisted(() => ({
  listPending: vi.fn(),
  setStatus: vi.fn(),
  pushAllPendingTransactions: vi.fn(),
  syncTransactionFromServer: vi.fn(),
}))

const isLocalOnlyRef: Ref<boolean> = ref(false)

vi.mock('./useFinanceAccessMode', () => ({
  useFinanceAccessMode: () => ({ isLocalOnly: isLocalOnlyRef }),
}))

vi.mock('../offline/transactionRepository', () => ({
  listPending: mocks.listPending,
  setStatus: mocks.setStatus,
}))

vi.mock('../offline/pushQueue', () => ({
  pushAllPendingTransactions: mocks.pushAllPendingTransactions,
}))

vi.mock('../offline/pullSync', () => ({
  syncTransactionFromServer: mocks.syncTransactionFromServer,
}))

interface Mounted {
  state: UseFinanceTransactionSyncReturn
  unmount: () => void
}

function mountSync(): Mounted {
  let captured: UseFinanceTransactionSyncReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFinanceTransactionSync()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useFinanceTransactionSync did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useFinanceTransactionSync（薄封裝，接對 transactionRepository／pushAllPendingTransactions／syncTransactionFromServer，L-OPS-03 迴歸測試）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isLocalOnlyRef.value = false
    mocks.listPending.mockResolvedValue([])
    mocks.pushAllPendingTransactions.mockResolvedValue({ networkDown: false })
    mocks.syncTransactionFromServer.mockResolvedValue(undefined)
  })

  it('掛載時呼叫 transactionRepository.listPending() 載入待送出草稿', async () => {
    mountSync()
    await flushPromises()

    expect(mocks.listPending).toHaveBeenCalledTimes(1)
  })

  it('syncNow() 依序呼叫 pushAllPendingTransactions() 與 syncTransactionFromServer()（交易專屬的 push/pull 函式）', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    vi.clearAllMocks()
    mocks.pushAllPendingTransactions.mockResolvedValue({ networkDown: false })

    await state.syncNow()

    expect(mocks.pushAllPendingTransactions).toHaveBeenCalledTimes(1)
    expect(mocks.syncTransactionFromServer).toHaveBeenCalledTimes(1)
    unmount()
  })
})
