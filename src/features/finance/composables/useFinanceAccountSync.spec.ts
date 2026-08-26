import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useFinanceAccountSync, type UseFinanceAccountSyncReturn } from './useFinanceAccountSync'

const mocks = vi.hoisted(() => ({
  listPending: vi.fn(),
  setStatus: vi.fn(),
  pushAllPendingAccounts: vi.fn(),
  syncFromServer: vi.fn(),
}))

const isLocalOnlyRef: Ref<boolean> = ref(false)

vi.mock('./useFinanceAccessMode', () => ({
  useFinanceAccessMode: () => ({ isLocalOnly: isLocalOnlyRef }),
}))

vi.mock('../offline/accountRepository', () => ({
  listPending: mocks.listPending,
  setStatus: mocks.setStatus,
}))

vi.mock('../offline/pushQueue', () => ({
  pushAllPendingAccounts: mocks.pushAllPendingAccounts,
}))

vi.mock('../offline/pullSync', () => ({
  syncFromServer: mocks.syncFromServer,
}))

interface Mounted {
  state: UseFinanceAccountSyncReturn
  unmount: () => void
}

function mountSync(): Mounted {
  let captured: UseFinanceAccountSyncReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFinanceAccountSync()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useFinanceAccountSync did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useFinanceAccountSync（薄封裝，接對 accountRepository／pushAllPendingAccounts／syncFromServer，L-OPS-03 迴歸測試）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isLocalOnlyRef.value = false
    mocks.listPending.mockResolvedValue([])
    mocks.pushAllPendingAccounts.mockResolvedValue({ networkDown: false })
    mocks.syncFromServer.mockResolvedValue(undefined)
  })

  it('掛載時呼叫 accountRepository.listPending() 載入待送出草稿', async () => {
    mountSync()
    await flushPromises()

    expect(mocks.listPending).toHaveBeenCalledTimes(1)
  })

  it('syncNow() 依序呼叫 pushAllPendingAccounts() 與 syncFromServer()（帳戶專屬的 push/pull 函式）', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    vi.clearAllMocks()
    mocks.pushAllPendingAccounts.mockResolvedValue({ networkDown: false })

    await state.syncNow()

    expect(mocks.pushAllPendingAccounts).toHaveBeenCalledTimes(1)
    expect(mocks.syncFromServer).toHaveBeenCalledTimes(1)
    unmount()
  })
})
