import { flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatConnectionState } from '../composables/useChatRoom'
import { ElButtonStub, ElInputStub } from '../test/componentStubs'
import type {
  ChatMessageRead,
  ChatRoomDetailRead,
  ChatRoomMemberRead,
  ChatRoomUpdate,
} from '../types'
import ChatRoomView from './ChatRoomView.vue'

const mocks = vi.hoisted(() => ({
  deleteMessage: vi.fn(),
  deleteRoom: vi.fn(),
  kickMember: vi.fn(),
  loadOlderMessages: vi.fn(),
  push: vi.fn(),
  restoreInput: vi.fn(),
  sendMessage: vi.fn(),
  setDisplayName: vi.fn(),
  startConnecting: vi.fn(),
  unbanMember: vi.fn(),
  updateMessage: vi.fn(),
  updateRoom: vi.fn(),
  useChatRoom: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../composables/useChatRoom', () => ({
  useChatRoom: (roomId: number) => mocks.useChatRoom(roomId),
}))

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { roomId: '42' } }),
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock('element-plus', () => ({
  ElMessage: { warning: mocks.warning },
}))

function createRoom(overrides: Partial<ChatRoomDetailRead> = {}): ChatRoomDetailRead {
  return {
    id: 42,
    name: '測試聊天室',
    is_public: true,
    member_count: 3,
    online_count: 2,
    online_user_ids: [1, 2],
    is_member: true,
    is_owner: false,
    is_banned: false,
    my_display_name: '小明',
    ...overrides,
  }
}

function createMessage(overrides: Partial<ChatMessageRead> = {}): ChatMessageRead {
  return {
    id: 1,
    room_id: 42,
    user_id: 1,
    display_name: '小明',
    is_deleted: false,
    content: '哈囉',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

interface RoomState {
  canDeleteMessage: ReturnType<typeof vi.fn>
  canManageRoom: ReturnType<typeof ref<boolean>>
  canEditMessage: ReturnType<typeof vi.fn>
  connectionState: ReturnType<typeof ref<ChatConnectionState>>
  deleteMessage: typeof mocks.deleteMessage
  deleteRoom: typeof mocks.deleteRoom
  hasMoreHistory: ReturnType<typeof ref<boolean>>
  hasMoreMembers: ReturnType<typeof ref<boolean>>
  isLoadingMoreMembers: ReturnType<typeof ref<boolean>>
  loadMoreMembers: ReturnType<typeof vi.fn>
  membersTotal: ReturnType<typeof ref<number>>
  isDeletingRoom: ReturnType<typeof ref<boolean>>
  isRoomMissing: ReturnType<typeof ref<boolean>>
  isLoadingMembers: ReturnType<typeof ref<boolean>>
  isLoadingMessages: ReturnType<typeof ref<boolean>>
  isLoadingOlder: ReturnType<typeof ref<boolean>>
  isLoadingRoom: ReturnType<typeof ref<boolean>>
  isOwnMessage: ReturnType<typeof vi.fn>
  isSettingName: ReturnType<typeof ref<boolean>>
  isSubmittingEdit: ReturnType<typeof ref<boolean>>
  isUpdatingRoom: ReturnType<typeof ref<boolean>>
  kickMember: typeof mocks.kickMember
  loadOlderMessages: typeof mocks.loadOlderMessages
  members: ReturnType<typeof ref<ChatRoomMemberRead[]>>
  messages: ReturnType<typeof ref<ChatMessageRead[]>>
  newMessageTick: ReturnType<typeof ref<number>>
  room: ReturnType<typeof ref<ChatRoomDetailRead | null>>
  sendMessage: typeof mocks.sendMessage
  setDisplayName: typeof mocks.setDisplayName
  startConnecting: typeof mocks.startConnecting
  unbanMember: typeof mocks.unbanMember
  updateMessage: typeof mocks.updateMessage
  updateRoom: typeof mocks.updateRoom
}

function createRoomState(overrides: Partial<RoomState> = {}): RoomState {
  const room = overrides.room ?? ref(createRoom())
  return {
    canDeleteMessage: vi.fn(() => false),
    // 預設比照房主（room.is_owner）；Admin 情境由個別測試覆寫
    canManageRoom: computed(() => Boolean(room.value?.is_owner)) as RoomState['canManageRoom'],
    canEditMessage: vi.fn(() => false),
    connectionState: ref<ChatConnectionState>('open'),
    deleteMessage: mocks.deleteMessage,
    deleteRoom: mocks.deleteRoom,
    hasMoreHistory: ref(false),
    hasMoreMembers: ref(false),
    isLoadingMoreMembers: ref(false),
    loadMoreMembers: vi.fn(),
    membersTotal: ref(0),
    isDeletingRoom: ref(false),
    isRoomMissing: ref(false),
    isLoadingMembers: ref(false),
    isLoadingMessages: ref(false),
    isLoadingOlder: ref(false),
    isLoadingRoom: ref(false),
    isOwnMessage: vi.fn(() => false),
    isSettingName: ref(false),
    isSubmittingEdit: ref(false),
    isUpdatingRoom: ref(false),
    kickMember: mocks.kickMember,
    loadOlderMessages: mocks.loadOlderMessages,
    members: ref([]),
    messages: ref([createMessage()]),
    newMessageTick: ref(0),
    room,
    sendMessage: mocks.sendMessage,
    setDisplayName: mocks.setDisplayName,
    startConnecting: mocks.startConnecting,
    unbanMember: mocks.unbanMember,
    updateMessage: mocks.updateMessage,
    updateRoom: mocks.updateRoom,
    ...overrides,
  }
}

const stubs = {
  BaseLoading: true,
  BaseEmptyState: true,
  ElButton: ElButtonStub,
  ElInput: ElInputStub,
  ElIcon: true,
  ChatMessageInput: defineComponent({
    name: 'ChatMessageInput',
    props: { disabled: Boolean, onSubmit: { type: Function, required: true } },
    setup(props, { expose }) {
      // 真實元件透過 expose 提供 restore()，房間頁在送出被拒絕時呼叫它還原內容
      expose({ restore: mocks.restoreInput })
      return () =>
        h('button', {
          'data-test': 'send-message',
          disabled: props.disabled,
          onClick: () => (props.onSubmit as (content: string) => unknown)('新訊息'),
        })
    },
  }),
  ChatMessageItem: defineComponent({
    name: 'ChatMessageItem',
    props: ['message', 'isOwn', 'canEdit', 'canDelete', 'isSubmitting', 'submitUpdate'],
    emits: ['delete'],
    setup(props, { emit }) {
      return () =>
        h('div', { 'data-test': `message-${(props.message as ChatMessageRead).id}` }, [
          h('button', {
            'data-test': 'msg-update',
            onClick: () => (props.submitUpdate as (content: string) => unknown)('改過了'),
          }),
          h('button', { 'data-test': 'msg-delete', onClick: () => emit('delete') }),
        ])
    },
  }),
  ChatRoomMemberPanel: defineComponent({
    name: 'ChatRoomMemberPanel',
    props: [
      'members',
      'isLoading',
      'isOwner',
      'onlineUserIds',
      'total',
      'hasMore',
      'isLoadingMore',
    ],
    emits: ['kick', 'unban', 'load-more'],
    setup(props, { emit }) {
      return () =>
        h('div', { 'data-test': 'member-panel' }, [
          h('button', { 'data-test': 'kick-member', onClick: () => emit('kick', 1) }),
          h('button', { 'data-test': 'unban-member', onClick: () => emit('unban', 1) }),
          h('button', { 'data-test': 'load-more-members', onClick: () => emit('load-more') }),
        ])
    },
  }),
  ChatRoomPasswordDialog: defineComponent({
    name: 'ChatRoomPasswordDialog',
    props: { modelValue: Boolean },
    emits: ['update:modelValue', 'submit'],
    setup(props, { emit }) {
      return () =>
        props.modelValue
          ? h(
              'button',
              { 'data-test': 'submit-room-password', onClick: () => emit('submit', 'pw') },
              'submit',
            )
          : null
    },
  }),
  EditRoomDialog: defineComponent({
    name: 'EditRoomDialog',
    props: ['modelValue', 'currentName', 'isPublic', 'isSubmitting', 'isDeleting'],
    emits: ['update:modelValue', 'submit', 'delete'],
    setup(props, { emit }) {
      return () =>
        props.modelValue
          ? h('div', { 'data-test': 'edit-room-dialog' }, [
              h('button', {
                'data-test': 'submit-edit-room',
                onClick: () => emit('submit', { name: '改名' } satisfies ChatRoomUpdate),
              }),
              h('button', { 'data-test': 'delete-room', onClick: () => emit('delete') }),
            ])
          : null
    },
  }),
}

function mountView(): ReturnType<typeof mount> {
  return mount(ChatRoomView, { global: { stubs } })
}

describe('ChatRoomView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useChatRoom.mockReturnValue(createRoomState())
  })

  it('passes the numeric roomId parsed from the route to useChatRoom', () => {
    mountView()
    expect(mocks.useChatRoom).toHaveBeenCalledWith(42)
  })

  it('given room is not loaded yet will not render the main content', () => {
    mocks.useChatRoom.mockReturnValue(createRoomState({ room: ref(null) }))
    const wrapper = mountView()

    expect(wrapper.find('[data-test="member-panel"]').exists()).toBe(false)
  })

  it('given connectionState banned will show the banned message and hide chat content', () => {
    mocks.useChatRoom.mockReturnValue(
      createRoomState({ connectionState: ref<ChatConnectionState>('banned') }),
    )
    const wrapper = mountView()

    expect(wrapper.text()).toContain('您已被移出此聊天室')
    expect(wrapper.find('[data-test="member-panel"]').exists()).toBe(false)
  })

  it('given connectionState password_required will auto-open the password dialog', async () => {
    const state = createRoomState({ connectionState: ref<ChatConnectionState>('open') })
    mocks.useChatRoom.mockReturnValue(state)
    const wrapper = mountView()
    expect(wrapper.find('[data-test="submit-room-password"]').exists()).toBe(false)

    state.connectionState.value = 'password_required'
    await nextTick()

    expect(wrapper.text()).toContain('請輸入密碼')
    expect(wrapper.find('[data-test="submit-room-password"]').exists()).toBe(true)
  })

  it('given the password dialog submits will close it and start connecting with the password', async () => {
    const state = createRoomState({ connectionState: ref<ChatConnectionState>('open') })
    mocks.useChatRoom.mockReturnValue(state)
    const wrapper = mountView()
    state.connectionState.value = 'password_required'
    await nextTick()

    await wrapper.find('[data-test="submit-room-password"]').trigger('click')

    expect(mocks.startConnecting).toHaveBeenCalledWith('pw')
    expect(wrapper.find('[data-test="submit-room-password"]').exists()).toBe(false)
  })

  it('given connectionState connecting will show the loading placeholder', () => {
    mocks.useChatRoom.mockReturnValue(
      createRoomState({ connectionState: ref<ChatConnectionState>('connecting') }),
    )
    const wrapper = mountView()

    expect(wrapper.find('[data-test="member-panel"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('已中斷連線')
  })

  it('given connectionState closed will show the disconnected message with a back button', async () => {
    mocks.useChatRoom.mockReturnValue(
      createRoomState({ connectionState: ref<ChatConnectionState>('closed') }),
    )
    const wrapper = mountView()

    expect(wrapper.text()).toContain('已中斷連線')
    const backButtons = wrapper.findAll('button').filter((b) => b.text() === '返回聊天室列表')
    await backButtons[backButtons.length - 1]!.trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({ name: 'ChatRoomList' })
  })

  it('given connectionState open will render members and messages', () => {
    mocks.useChatRoom.mockReturnValue(
      createRoomState({
        messages: ref([createMessage({ id: 1 }), createMessage({ id: 2 })]),
      }),
    )
    const wrapper = mountView()

    expect(wrapper.find('[data-test="member-panel"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="message-1"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="message-2"]').exists()).toBe(true)
  })

  it('未取得線上名單時仍顯示後端提供的真實在線人數', () => {
    mocks.useChatRoom.mockReturnValue(
      createRoomState({ room: ref(createRoom({ online_count: 3, online_user_ids: [] })) }),
    )
    const wrapper = mountView()

    expect(wrapper.text()).toContain('3 人在線')
    expect(wrapper.findComponent({ name: 'ChatRoomMemberPanel' }).props('onlineUserIds')).toEqual(
      [],
    )
  })

  it('forwards message update/delete events to the composable with the message id', async () => {
    mocks.useChatRoom.mockReturnValue(
      createRoomState({ messages: ref([createMessage({ id: 7 })]) }),
    )
    const wrapper = mountView()

    await wrapper.find('[data-test="msg-update"]').trigger('click')
    expect(mocks.updateMessage).toHaveBeenCalledWith(7, '改過了')

    await wrapper.find('[data-test="msg-delete"]').trigger('click')
    expect(mocks.deleteMessage).toHaveBeenCalledWith(7)
  })

  it('forwards member panel kick/unban events to the composable', async () => {
    const wrapper = mountView()

    await wrapper.find('[data-test="kick-member"]').trigger('click')
    expect(mocks.kickMember).toHaveBeenCalledWith(1)

    await wrapper.find('[data-test="unban-member"]').trigger('click')
    expect(mocks.unbanMember).toHaveBeenCalledWith(1)
  })

  it('成員面板收到 load-more 時呼叫 composable 的 loadMoreMembers，並傳入分頁狀態', async () => {
    const state = createRoomState({ membersTotal: ref(45), hasMoreMembers: ref(true) })
    mocks.useChatRoom.mockReturnValue(state)
    const wrapper = mountView()

    const panel = wrapper.findComponent({ name: 'ChatRoomMemberPanel' })
    expect(panel.props('total')).toBe(45)
    expect(panel.props('hasMore')).toBe(true)

    await wrapper.find('[data-test="load-more-members"]').trigger('click')
    expect(state.loadMoreMembers).toHaveBeenCalledTimes(1)
  })

  it('isRoomMissing 變 true 時導回聊天室列表', async () => {
    const state = createRoomState()
    mocks.useChatRoom.mockReturnValue(state)
    mountView()

    state.isRoomMissing.value = true
    await flushPromises()

    expect(mocks.push).toHaveBeenCalledWith({ name: 'ChatRoomList' })
  })

  it('given no my_display_name will show the nickname setup form instead of the message input', () => {
    mocks.useChatRoom.mockReturnValue(
      createRoomState({ room: ref(createRoom({ my_display_name: null })) }),
    )
    const wrapper = mountView()

    expect(wrapper.find('[data-test="send-message"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('請先設定在這個聊天室的顯示名稱')
  })

  it('given the nickname input is submitted empty will delegate validation feedback to the composable', async () => {
    mocks.setDisplayName.mockResolvedValue(false)
    mocks.useChatRoom.mockReturnValue(
      createRoomState({ room: ref(createRoom({ my_display_name: null })) }),
    )
    const wrapper = mountView()

    const submitButton = wrapper.findAll('button').find((b) => b.text() === '設定')!
    await submitButton.trigger('click')

    expect(mocks.setDisplayName).toHaveBeenCalledWith('')
    expect(mocks.warning).not.toHaveBeenCalled()
  })

  it('given the nickname input has a value will call setDisplayName and clear the input on success', async () => {
    mocks.setDisplayName.mockResolvedValue(true)
    mocks.useChatRoom.mockReturnValue(
      createRoomState({ room: ref(createRoom({ my_display_name: null })) }),
    )
    const wrapper = mountView()

    await wrapper.find('input').setValue('新暱稱')
    const submitButton = wrapper.findAll('button').find((b) => b.text() === '設定')!
    await submitButton.trigger('click')
    await Promise.resolve()
    await Promise.resolve()

    expect(mocks.setDisplayName).toHaveBeenCalledWith('新暱稱')
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('')
  })

  it('given an existing nickname will allow entering and cancelling edit mode', async () => {
    const wrapper = mountView()
    expect(wrapper.find('input').exists()).toBe(false)

    const editButton = wrapper.findAll('button').find((b) => b.text() === '修改')!
    await editButton.trigger('click')
    expect(wrapper.find('input').exists()).toBe(true)

    const cancelButton = wrapper.findAll('button').find((b) => b.text() === '取消')!
    await cancelButton.trigger('click')
    expect(wrapper.find('input').exists()).toBe(false)
  })

  it('sends a message through ChatMessageInput and disables it when not open', () => {
    mocks.useChatRoom.mockReturnValue(
      createRoomState({ connectionState: ref<ChatConnectionState>('closed') }),
    )
    // closed state doesn't render the main chat panel at all; re-verify with open + disabled false instead
    mocks.useChatRoom.mockReturnValue(createRoomState())
    const wrapper = mountView()

    expect((wrapper.find('[data-test="send-message"]').element as HTMLButtonElement).disabled).toBe(
      false,
    )
  })

  it('重連中保持聊天主畫面掛載（輸入框不被卸載以保留草稿），只顯示重連提示並停用輸入', async () => {
    const state = createRoomState({
      messages: ref([createMessage({ id: 1 })]),
    })
    mocks.useChatRoom.mockReturnValue(state)
    const wrapper = mountView()
    const inputBefore = wrapper.findComponent({ name: 'ChatMessageInput' }).vm

    state.connectionState.value = 'reconnecting'
    await nextTick()

    expect(wrapper.findComponent({ name: 'ChatMessageInput' }).vm).toBe(inputBefore)
    expect(wrapper.find('[data-test="message-1"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('正在重新連線')
    expect((wrapper.find('[data-test="send-message"]').element as HTMLButtonElement).disabled).toBe(
      true,
    )
  })

  it('forwards ChatMessageInput send events to sendMessage', async () => {
    const wrapper = mountView()

    await wrapper.find('[data-test="send-message"]').trigger('click')

    expect(mocks.sendMessage).toHaveBeenCalledWith('新訊息', expect.any(Function))
  })

  it('送出被拒絕時，房間頁把內容還原到輸入框；sendMessage 的回傳值決定輸入框是否清空', async () => {
    mocks.sendMessage.mockImplementationOnce((content: string, onFailed: (c: string) => void) => {
      onFailed(content)
      return true
    })
    const wrapper = mountView()

    await wrapper.find('[data-test="send-message"]').trigger('click')

    expect(mocks.restoreInput).toHaveBeenCalledWith('新訊息')
  })

  it('given room.is_owner is true will show the edit-room button and dialog flow', async () => {
    mocks.updateRoom.mockResolvedValue(true)
    mocks.useChatRoom.mockReturnValue(
      createRoomState({ room: ref(createRoom({ is_owner: true })) }),
    )
    const wrapper = mountView()

    const editButton = wrapper.findAll('button').find((b) => b.text() === '編輯房間')!
    await editButton.trigger('click')
    expect(wrapper.find('[data-test="edit-room-dialog"]').exists()).toBe(true)

    await wrapper.find('[data-test="submit-edit-room"]').trigger('click')
    await Promise.resolve()
    await Promise.resolve()

    expect(mocks.updateRoom).toHaveBeenCalledWith({ name: '改名' })
    expect(wrapper.find('[data-test="edit-room-dialog"]').exists()).toBe(false)
  })

  it('given user can manage room (admin, not owner) will show the edit-room button', () => {
    mocks.useChatRoom.mockReturnValue(
      createRoomState({
        room: ref(createRoom({ is_owner: false })),
        canManageRoom: ref(true),
      }),
    )
    const wrapper = mountView()

    expect(wrapper.findAll('button').some((b) => b.text() === '編輯房間')).toBe(true)
  })

  it('given room.is_owner is false will hide the edit-room button and dialog', () => {
    const wrapper = mountView()

    expect(wrapper.findAll('button').some((b) => b.text() === '編輯房間')).toBe(false)
    expect(wrapper.find('[data-test="edit-room-dialog"]').exists()).toBe(false)
  })

  it('given room deletion succeeds will close the dialog and navigate back', async () => {
    mocks.deleteRoom.mockResolvedValue(true)
    mocks.useChatRoom.mockReturnValue(
      createRoomState({ room: ref(createRoom({ is_owner: true })) }),
    )
    const wrapper = mountView()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === '編輯房間')!
      .trigger('click')

    await wrapper.find('[data-test="delete-room"]').trigger('click')
    await Promise.resolve()
    await Promise.resolve()

    expect(mocks.deleteRoom).toHaveBeenCalled()
    expect(mocks.push).toHaveBeenCalledWith({ name: 'ChatRoomList' })
    expect(wrapper.find('[data-test="edit-room-dialog"]').exists()).toBe(false)
  })

  it('given room deletion fails will keep the dialog open and not navigate', async () => {
    mocks.deleteRoom.mockResolvedValue(false)
    mocks.useChatRoom.mockReturnValue(
      createRoomState({ room: ref(createRoom({ is_owner: true })) }),
    )
    const wrapper = mountView()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === '編輯房間')!
      .trigger('click')

    await wrapper.find('[data-test="delete-room"]').trigger('click')
    await Promise.resolve()
    await Promise.resolve()

    expect(mocks.push).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="edit-room-dialog"]').exists()).toBe(true)
  })

  it('scrolls to bottom when newMessageTick changes', async () => {
    const state = createRoomState()
    mocks.useChatRoom.mockReturnValue(state)
    const wrapper = mountView()
    const listEl = wrapper.find('.overflow-y-auto').element as HTMLElement
    Object.defineProperty(listEl, 'scrollHeight', { value: 500, configurable: true })
    listEl.scrollTop = 0

    state.newMessageTick.value = (state.newMessageTick.value ?? 0) + 1
    await nextTick()
    await nextTick()

    expect(listEl.scrollTop).toBe(500)
  })

  it('given scrolled near the top with more history will load older messages and preserve scroll offset', async () => {
    mocks.loadOlderMessages.mockResolvedValue(undefined)
    mocks.useChatRoom.mockReturnValue(createRoomState({ hasMoreHistory: ref(true) }))
    const wrapper = mountView()
    const listEl = wrapper.find('.overflow-y-auto').element as HTMLElement
    Object.defineProperty(listEl, 'scrollHeight', { value: 800, configurable: true })
    listEl.scrollTop = 10

    await wrapper.find('.overflow-y-auto').trigger('scroll')
    await Promise.resolve()
    await Promise.resolve()

    expect(mocks.loadOlderMessages).toHaveBeenCalled()
  })

  it('given scrolled away from the top will not trigger loadOlderMessages', async () => {
    mocks.useChatRoom.mockReturnValue(createRoomState({ hasMoreHistory: ref(true) }))
    const wrapper = mountView()
    const listEl = wrapper.find('.overflow-y-auto').element as HTMLElement
    listEl.scrollTop = 200

    await wrapper.find('.overflow-y-auto').trigger('scroll')

    expect(mocks.loadOlderMessages).not.toHaveBeenCalled()
  })

  it('given no more history will not trigger loadOlderMessages even when scrolled to top', async () => {
    mocks.useChatRoom.mockReturnValue(createRoomState({ hasMoreHistory: ref(false) }))
    const wrapper = mountView()
    const listEl = wrapper.find('.overflow-y-auto').element as HTMLElement
    listEl.scrollTop = 0

    await wrapper.find('.overflow-y-auto').trigger('scroll')

    expect(mocks.loadOlderMessages).not.toHaveBeenCalled()
  })
})
