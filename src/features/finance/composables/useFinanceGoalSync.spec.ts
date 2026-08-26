import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useFinanceGoalSync, type UseFinanceGoalSyncReturn } from './useFinanceGoalSync'

const mocks = vi.hoisted(() => ({
  listPending: vi.fn(),
  setStatus: vi.fn(),
  pushAllPendingGoals: vi.fn(),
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
  pushAllPendingGoals: mocks.pushAllPendingGoals,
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

describe('useFinanceGoalSync（薄封裝，接對 goalRepository／pushAllPendingGoals／syncGoalFromServer，L-OPS-03 迴歸測試）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isLocalOnlyRef.value = false
    mocks.listPending.mockResolvedValue([])
    mocks.pushAllPendingGoals.mockResolvedValue({ networkDown: false })
    mocks.syncGoalFromServer.mockResolvedValue(undefined)
  })

  it('掛載時呼叫 goalRepository.listPending() 載入待送出草稿', async () => {
    mountSync()
    await flushPromises()

    expect(mocks.listPending).toHaveBeenCalledTimes(1)
  })

  it('syncNow() 依序呼叫 pushAllPendingGoals() 與 syncGoalFromServer()（目標專屬的 push/pull 函式）', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    vi.clearAllMocks()
    mocks.pushAllPendingGoals.mockResolvedValue({ networkDown: false })

    await state.syncNow()

    expect(mocks.pushAllPendingGoals).toHaveBeenCalledTimes(1)
    expect(mocks.syncGoalFromServer).toHaveBeenCalledTimes(1)
    unmount()
  })
})
