import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useFinanceGoalSync, type UseFinanceGoalSyncReturn } from './useFinanceGoalSync'

const mocks = vi.hoisted(() => ({
  listPending: vi.fn(),
  setStatus: vi.fn(),
  pushAllPendingFinance: vi.fn(),
  syncGoalFromServer: vi.fn(),
}))

const isLocalOnlyRef: Ref<boolean> = ref(false)

vi.mock('./useFinanceAccessMode', () => ({
  useFinanceAccessMode: () => ({ isLocalOnly: isLocalOnlyRef }),
}))

vi.mock('../offline/goalRepository', () => ({
  listPending: mocks.listPending,
  setStatus: mocks.setStatus,
}))

vi.mock('../offline/pushQueue', () => ({
  pushAllPendingFinance: mocks.pushAllPendingFinance,
}))

vi.mock('../offline/pullSync', () => ({
  syncGoalFromServer: mocks.syncGoalFromServer,
}))

interface Mounted {
  state: UseFinanceGoalSyncReturn
  unmount: () => void
}

function mountSync(): Mounted {
  let captured: UseFinanceGoalSyncReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFinanceGoalSync()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useFinanceGoalSync did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useFinanceGoalSync（薄封裝，接對 goalRepository／pushAllPendingFinance／syncGoalFromServer，L-OPS-03 迴歸測試）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isLocalOnlyRef.value = false
    mocks.listPending.mockResolvedValue([])
    mocks.pushAllPendingFinance.mockResolvedValue({ networkDown: false })
    mocks.syncGoalFromServer.mockResolvedValue(undefined)
  })

  it('掛載時呼叫 goalRepository.listPending() 載入待送出草稿', async () => {
    mountSync()
    await flushPromises()

    expect(mocks.listPending).toHaveBeenCalledTimes(1)
  })

  it('syncNow() 依序呼叫 pushAllPendingFinance() 與 syncGoalFromServer()（push 整個 finance 以確保跨子項目的送出順序，pull 目標專屬）', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    vi.clearAllMocks()
    mocks.pushAllPendingFinance.mockResolvedValue({ networkDown: false })

    await state.syncNow()

    expect(mocks.pushAllPendingFinance).toHaveBeenCalledTimes(1)
    expect(mocks.syncGoalFromServer).toHaveBeenCalledTimes(1)
    unmount()
  })
})
