import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useDateInviteList, type UseDateInviteListReturn } from './useDateInviteList'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
}))

vi.mock('../api', () => ({
  dateInviteAPI: {
    list: mocks.list,
  },
}))

function mountDateInviteList(): { state: UseDateInviteListReturn; unmount: () => void } {
  let captured: UseDateInviteListReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useDateInviteList()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useDateInviteList did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useDateInviteList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.list.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
  })

  it('掛載時以預設分頁參數自動抓一次清單', async () => {
    const { unmount } = mountDateInviteList()
    await flushPromises()

    expect(mocks.list).toHaveBeenCalledTimes(1)
    expect(mocks.list).toHaveBeenCalledWith({ page: 1, per_page: 20 })
    unmount()
  })

  it('回傳資料寫入 list 與 total', async () => {
    mocks.list.mockResolvedValue({
      result: true,
      data: {
        items: [
          {
            id: 1,
            title: '週末約會',
            status: 'open',
            available_start_at: '2026-10-10T00:00:00Z',
            available_end_at: '2026-10-12T23:59:59Z',
            expires_at: '2026-10-09T23:59:59Z',
            finalized_date: null,
            finalized_period: null,
            style: 'normal',
            created_at: '2026-09-01T00:00:00Z',
          },
        ],
        total: 1,
      },
    })

    const { state, unmount } = mountDateInviteList()
    await flushPromises()

    expect(state.list.value).toHaveLength(1)
    expect(state.total.value).toBe(1)
    unmount()
  })
})
