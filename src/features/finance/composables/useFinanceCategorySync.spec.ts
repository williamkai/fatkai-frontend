import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useFinanceCategorySync, type UseFinanceCategorySyncReturn } from './useFinanceCategorySync'

const mocks = vi.hoisted(() => ({
  listPending: vi.fn(),
  setStatus: vi.fn(),
  pushAllPendingCategories: vi.fn(),
  syncCategoryFromServer: vi.fn(),
}))

const isLocalOnlyRef: Ref<boolean> = ref(false)

vi.mock('./useFinanceAccessMode', () => ({
  useFinanceAccessMode: () => ({ isLocalOnly: isLocalOnlyRef }),
}))

vi.mock('../offline/categoryRepository', () => ({
  listPending: mocks.listPending,
  setStatus: mocks.setStatus,
}))

vi.mock('../offline/pushQueue', () => ({
  pushAllPendingCategories: mocks.pushAllPendingCategories,
}))

vi.mock('../offline/pullSync', () => ({
  syncCategoryFromServer: mocks.syncCategoryFromServer,
}))

interface Mounted {
  state: UseFinanceCategorySyncReturn
  unmount: () => void
}

function mountSync(): Mounted {
  let captured: UseFinanceCategorySyncReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFinanceCategorySync()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useFinanceCategorySync did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useFinanceCategorySync（薄封裝，接對 categoryRepository／pushAllPendingCategories／syncCategoryFromServer，L-OPS-03 迴歸測試）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isLocalOnlyRef.value = false
    mocks.listPending.mockResolvedValue([])
    mocks.pushAllPendingCategories.mockResolvedValue({ networkDown: false })
    mocks.syncCategoryFromServer.mockResolvedValue(undefined)
  })

  it('掛載時呼叫 categoryRepository.listPending() 載入待送出草稿', async () => {
    mountSync()
    await flushPromises()

    expect(mocks.listPending).toHaveBeenCalledTimes(1)
  })

  it('syncNow() 依序呼叫 pushAllPendingCategories() 與 syncCategoryFromServer()（分類專屬的 push/pull 函式）', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    vi.clearAllMocks()
    mocks.pushAllPendingCategories.mockResolvedValue({ networkDown: false })

    await state.syncNow()

    expect(mocks.pushAllPendingCategories).toHaveBeenCalledTimes(1)
    expect(mocks.syncCategoryFromServer).toHaveBeenCalledTimes(1)
    unmount()
  })
})
