import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createChatRoomMember } from '../test/fixtures'
import { BaseCardStub, BaseListItemStub, BaseLoadingStub } from '../test/componentStubs'
import ChatRoomMemberPanel from './ChatRoomMemberPanel.vue'

const authMock = vi.hoisted(() => ({
  store: { user: { id: 1 } as { id: number } | null },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => authMock.store,
}))

function mountPanel(props: Record<string, unknown>): ReturnType<typeof mount> {
  return mount(ChatRoomMemberPanel, {
    props: {
      members: [],
      isLoading: false,
      isOwner: false,
      total: 0,
      hasMore: false,
      isLoadingMore: false,
      ...props,
    },
    global: {
      stubs: {
        ElIcon: true,
        'i-ep-arrow-down': true,
        BaseCard: BaseCardStub,
        BaseLoading: BaseLoadingStub,
        BaseListItem: BaseListItemStub,
      },
    },
  })
}

describe('ChatRoomMemberPanel', () => {
  it('無成員時顯示提示；有成員時顯示人數與名稱', () => {
    const empty = mountPanel({ members: [] })
    expect(empty.text()).toContain('目前沒有成員')
    expect(empty.text()).toContain('成員（0）')

    const withMembers = mountPanel({
      members: [createChatRoomMember({ user_id: 2, display_name: '阿華' })],
    })
    expect(withMembers.text()).toContain('成員（1）')
    expect(withMembers.text()).toContain('阿華')
  })

  it('display_name 為 null 時顯示「尚未設定暱稱」；房主顯示「房主」標籤', () => {
    const wrapper = mountPanel({
      members: [
        createChatRoomMember({ user_id: 2, display_name: null }),
        createChatRoomMember({ user_id: 3, display_name: '房主本人', is_owner: true }),
      ],
    })
    expect(wrapper.text()).toContain('尚未設定暱稱')
    expect(wrapper.text()).toContain('房主')
  })

  it('已封鎖成員獨立分組顯示，非房主時不顯示封鎖分組', () => {
    const notOwner = mountPanel({
      isOwner: false,
      members: [createChatRoomMember({ user_id: 2, is_banned: true, display_name: '被封鎖者' })],
    })
    expect(notOwner.text()).not.toContain('已封鎖成員')
    expect(notOwner.text()).not.toContain('被封鎖者')

    const owner = mountPanel({
      isOwner: true,
      members: [createChatRoomMember({ user_id: 2, is_banned: true, display_name: '被封鎖者' })],
    })
    expect(owner.text()).toContain('已封鎖成員（1）')
    expect(owner.text()).toContain('被封鎖者')
  })

  it('房主可移除一般成員（非自己、非房主），點擊觸發 kick', async () => {
    const wrapper = mountPanel({
      isOwner: true,
      members: [createChatRoomMember({ user_id: 2, display_name: '一般成員' })],
    })

    const kickBtn = wrapper.get(
      'button[aria-label="封鎖 一般成員（對方無法再加入，可隨時解除封鎖）"]',
    )
    await kickBtn.trigger('click')
    expect(wrapper.emitted('kick')?.[0]).toEqual([2])
  })

  it('房主無法移除自己或另一位房主，不顯示移除鍵；非房主完全看不到移除鍵', () => {
    const ownerViewingSelfAndCoOwner = mountPanel({
      isOwner: true,
      members: [
        createChatRoomMember({ user_id: 1, display_name: '我自己' }),
        createChatRoomMember({ user_id: 2, display_name: '另一位房主', is_owner: true }),
      ],
    })
    expect(ownerViewingSelfAndCoOwner.find('button[aria-label^="將"]').exists()).toBe(false)

    const nonOwner = mountPanel({
      isOwner: false,
      members: [createChatRoomMember({ user_id: 2, display_name: '一般成員' })],
    })
    expect(nonOwner.find('button[aria-label^="將"]').exists()).toBe(false)
  })

  it('房主點擊解除封鎖觸發 unban', async () => {
    const wrapper = mountPanel({
      isOwner: true,
      members: [createChatRoomMember({ user_id: 2, is_banned: true, display_name: '被封鎖者' })],
    })

    await wrapper.get('button[aria-label="解除 被封鎖者 的封鎖"]').trigger('click')
    expect(wrapper.emitted('unban')?.[0]).toEqual([2])
  })

  it('onlineUserIds 內的成員顯示在線標記', () => {
    const wrapper = mountPanel({
      members: [createChatRoomMember({ user_id: 2 })],
      onlineUserIds: [2],
    })
    expect(wrapper.find('[aria-label="在線"]').exists()).toBe(true)
  })

  it('預設展開成員清單，點擊標題可收合／再點一次展開', async () => {
    const wrapper = mountPanel({ members: [createChatRoomMember({ display_name: '小明' })] })
    expect(wrapper.find('.max-h-72').exists()).toBe(true)
    expect(wrapper.text()).toContain('小明')

    await wrapper.get('button').trigger('click')
    expect(wrapper.find('.max-h-72').exists()).toBe(false)

    await wrapper.get('button').trigger('click')
    expect(wrapper.find('.max-h-72').exists()).toBe(true)
  })

  it('還有下一頁時顯示「載入更多」，點擊觸發 load-more；沒有下一頁時不顯示', async () => {
    const withMore = mountPanel({
      members: [createChatRoomMember({ user_id: 2 })],
      total: 45,
      hasMore: true,
    })
    const loadMore = withMore.findAll('button').find((b) => b.text() === '載入更多')
    expect(loadMore).toBeDefined()
    await loadMore?.trigger('click')
    expect(withMore.emitted('load-more')).toHaveLength(1)

    const noMore = mountPanel({ members: [createChatRoomMember({ user_id: 2 })], total: 1 })
    expect(noMore.findAll('button').some((b) => b.text() === '載入更多')).toBe(false)
  })

  it('載入更多進行中時按鈕停用，避免重複請求', () => {
    const wrapper = mountPanel({
      members: [createChatRoomMember({ user_id: 2 })],
      total: 45,
      hasMore: true,
      isLoadingMore: true,
    })
    const loadMore = wrapper.findAll('button').find((b) => b.text().includes('載入'))
    expect(loadMore?.attributes('disabled')).toBeDefined()
  })

  it('成員標題按鈕輸出 aria-expanded 並以 aria-controls 關聯成員區', async () => {
    const wrapper = mountPanel({ members: [createChatRoomMember({ display_name: '小明' })] })
    const toggle = wrapper.get('button')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    const controlsId = toggle.attributes('aria-controls')
    expect(controlsId).toBeTruthy()
    expect(wrapper.find(`#${controlsId}`).exists()).toBe(true)

    await toggle.trigger('click')
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('false')
  })

  it('非房主：標題人數使用後端 total（已載入筆數不足時仍顯示完整人數）', () => {
    const wrapper = mountPanel({
      members: [createChatRoomMember({ user_id: 2 })],
      total: 45,
      hasMore: true,
    })
    expect(wrapper.text()).toContain('成員（45）')
  })

  it('房主：total 含已封鎖成員，尚有下一頁時標題以「N+」表示不確定的下限', () => {
    const wrapper = mountPanel({
      isOwner: true,
      members: [createChatRoomMember({ user_id: 2 }), createChatRoomMember({ user_id: 3 })],
      total: 45,
      hasMore: true,
    })
    expect(wrapper.text()).toContain('成員（2+）')
  })
})
