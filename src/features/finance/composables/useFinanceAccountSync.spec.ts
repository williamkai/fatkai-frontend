import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useFinanceAccountSync, type UseFinanceAccountSyncReturn } from './useFinanceAccountSync'

const mocks = vi.hoisted(() => ({
  listPending: vi.fn(),
  setStatus: vi.fn(),
  pushAllPendingFinance: vi.fn(),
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
  pushAllPendingFinance: mocks.pushAllPendingFinance,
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

describe('useFinanceAccountSync（薄封裝，接對 accountRepository／pushAllPendingFinance／syncFromServer，L-OPS-03 迴歸測試）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isLocalOnlyRef.value = false
    mocks.listPending.mockResolvedValue([])
    mocks.pushAllPendingFinance.mockResolvedValue({ networkDown: false })
    mocks.syncFromServer.mockResolvedValue(undefined)
  })

  it('掛載時呼叫 accountRepository.listPending() 載入待送出草稿', async () => {
    mountSync()
    await flushPromises()

    expect(mocks.listPending).toHaveBeenCalledTimes(1)
  })

  it('syncNow() 依序呼叫 pushAllPendingFinance() 與 syncFromServer()（push 整個 finance 以確保跨子項目的送出順序，pull 帳戶專屬）', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    vi.clearAllMocks()
    mocks.pushAllPendingFinance.mockResolvedValue({ networkDown: false })

    await state.syncNow()

    expect(mocks.pushAllPendingFinance).toHaveBeenCalledTimes(1)
    expect(mocks.syncFromServer).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('syncFromServerOnly() 只拉取帳戶資料並刷新草稿，不重複 push 整個 finance', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    vi.clearAllMocks()

    await state.syncFromServerOnly()

    expect(mocks.pushAllPendingFinance).not.toHaveBeenCalled()
    expect(mocks.syncFromServer).toHaveBeenCalledTimes(1)
    expect(mocks.listPending).toHaveBeenCalledTimes(1)
    unmount()
  })
})
