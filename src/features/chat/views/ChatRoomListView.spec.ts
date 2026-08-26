import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import type { ChatRoomCreate, ChatRoomListItemRead } from '../types'
import ChatRoomListView from './ChatRoomListView.vue'

const mocks = vi.hoisted(() => ({
  activeModules: new Set<SystemModuleCode>(),
  changePage: vi.fn(),
  createRoom: vi.fn(),
  push: vi.fn(),
  setPendingRoomPassword: vi.fn(),
  useChatRoomList: vi.fn(),
}))

vi.mock('../composables/useChatRoomList', () => ({
  useChatRoomList: () => mocks.useChatRoomList(),
}))

vi.mock('../composables/pendingRoomPassword', () => ({
  setPendingRoomPassword: mocks.setPendingRoomPassword,
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    hasModule: (code: SystemModuleCode): boolean => mocks.activeModules.has(code),
  }),
}))

function createRoom(overrides: Partial<ChatRoomListItemRead> = {}): ChatRoomListItemRead {
  return {
    id: 1,
    name: '公開聊天室',
    is_public: true,
    member_count: 3,
    online_count: 1,
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

interface ListState {
  changePage: typeof mocks.changePage
  createRoom: typeof mocks.createRoom
  isCreating: ReturnType<typeof ref<boolean>>
  isLoading: ReturnType<typeof ref<boolean>>
  list: ReturnType<typeof ref<ChatRoomListItemRead[]>>
  queryParams: { page: number; per_page: number }
  total: ReturnType<typeof ref<number>>
}

function createListState(list: ChatRoomListItemRead[] = [createRoom()]): ListState {
  return {
    changePage: mocks.changePage,
    createRoom: mocks.createRoom,
    isCreating: ref(false),
    isLoading: ref(false),
    list: ref(list),
    queryParams: reactive({ page: 1, per_page: 12 }),
    total: ref(list.length),
  }
}

const ChatRoomCardStub = defineComponent({
  name: 'ChatRoomCard',
  props: { room: { type: Object, required: true } },
  emits: ['click'],
  setup(props, { emit }) {
    return () =>
      h(
        'button',
        {
          'data-test': `room-card-${(props.room as ChatRoomListItemRead).id}`,
          onClick: () => emit('click'),
        },
        (props.room as ChatRoomListItemRead).name,
      )
  },
})

const CreateRoomDialogStub = defineComponent({
  name: 'CreateRoomDialog',
  props: { modelValue: Boolean, isSubmitting: Boolean },
  emits: ['update:modelValue', 'submit'],
  setup(props, { emit }) {
    return () =>
      props.modelValue
        ? h('div', { 'data-test': 'create-room-dialog' }, [
            h(
              'button',
              {
                'data-test': 'submit-create',
                onClick: () =>
                  emit('submit', { name: '新聊天室', is_public: true } satisfies ChatRoomCreate),
              },
              'submit',
            ),
          ])
        : null
  },
})

const ChatRoomPasswordDialogStub = defineComponent({
  name: 'ChatRoomPasswordDialog',
  props: { modelValue: Boolean },
  emits: ['update:modelValue', 'submit'],
  setup(props, { emit }) {
    return () =>
      props.modelValue
        ? h(
            'button',
            { 'data-test': 'submit-password', onClick: () => emit('submit', 'secret') },
            'submit-password',
          )
        : null
  },
})

function mountView(): ReturnType<typeof mount> {
  return mount(ChatRoomListView, {
    global: {
      stubs: {
        BasePageHeader: true,
        BaseLoading: true,
        BaseEmptyState: defineComponent({
          name: 'BaseEmptyState',
          props: { title: String, description: String, actionLabel: String },
          emits: ['action'],
          setup(props, { emit }) {
            return () =>
              h('div', { 'data-test': 'empty-state' }, [
                h('span', props.title),
                props.actionLabel
                  ? h(
                      'button',
                      { 'data-test': 'empty-action', onClick: () => emit('action') },
                      props.actionLabel,
                    )
                  : null,
              ])
          },
        }),
        BasePagination: defineComponent({
          name: 'BasePagination',
          props: { total: Number },
          emits: ['change'],
          setup(props, { emit }) {
            return () =>
              (props.total ?? 0) > 0
                ? h('button', { 'data-test': 'page-change', onClick: () => emit('change', 2) })
                : null
          },
        }),
        ChatRoomCard: ChatRoomCardStub,
        CreateRoomDialog: CreateRoomDialogStub,
        ChatRoomPasswordDialog: ChatRoomPasswordDialogStub,
      },
    },
  })
}

describe('ChatRoomListView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.activeModules = new Set([SystemModuleCode.CHAT])
    mocks.useChatRoomList.mockReturnValue(createListState())
  })

  it('given rooms exist will render one ChatRoomCard per room', () => {
    mocks.useChatRoomList.mockReturnValue(
      createListState([createRoom({ id: 1 }), createRoom({ id: 2, name: '第二間' })]),
    )
    const wrapper = mountView()

    expect(wrapper.find('[data-test="room-card-1"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="room-card-2"]').exists()).toBe(true)
  })

  it('given empty list and has CHAT module will show the create-room empty state with action', () => {
    mocks.useChatRoomList.mockReturnValue(createListState([]))
    const wrapper = mountView()

    expect(wrapper.find('[data-test="empty-action"]').exists()).toBe(true)
  })

  it('given empty list and no CHAT module will show the locked empty state without action', () => {
    mocks.activeModules = new Set()
    mocks.useChatRoomList.mockReturnValue(createListState([]))
    const wrapper = mountView()

    expect(wrapper.find('[data-test="empty-action"]').exists()).toBe(false)
  })

  it('given no CHAT module will hide the create-room floating button', () => {
    mocks.activeModules = new Set()
    const wrapper = mountView()

    expect(wrapper.find('[aria-label="建立聊天室"]').exists()).toBe(false)
  })

  it('given a public room clicked will push directly to the room without opening the password dialog', async () => {
    mocks.useChatRoomList.mockReturnValue(createListState([createRoom({ id: 5, is_public: true })]))
    const wrapper = mountView()

    await wrapper.find('[data-test="room-card-5"]').trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({ name: 'ChatRoomDetail', params: { roomId: 5 } })
    expect(wrapper.find('[data-test="submit-password"]').exists()).toBe(false)
  })

  it('given a private room clicked will open the password dialog instead of navigating', async () => {
    mocks.useChatRoomList.mockReturnValue(
      createListState([createRoom({ id: 7, is_public: false })]),
    )
    const wrapper = mountView()

    await wrapper.find('[data-test="room-card-7"]').trigger('click')

    expect(mocks.push).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="submit-password"]').exists()).toBe(true)
  })

  it('given the password dialog submitted will remember the password and then navigate', async () => {
    mocks.useChatRoomList.mockReturnValue(
      createListState([createRoom({ id: 9, is_public: false })]),
    )
    const wrapper = mountView()
    await wrapper.find('[data-test="room-card-9"]').trigger('click')

    await wrapper.find('[data-test="submit-password"]').trigger('click')

    expect(mocks.setPendingRoomPassword).toHaveBeenCalledWith(9, 'secret')
    expect(mocks.push).toHaveBeenCalledWith({ name: 'ChatRoomDetail', params: { roomId: 9 } })
    expect(wrapper.find('[data-test="submit-password"]').exists()).toBe(false)
  })

  it('given create-room submitted successfully will close the dialog', async () => {
    mocks.createRoom.mockResolvedValue(true)
    const wrapper = mountView()
    await wrapper.find('[aria-label="建立聊天室"]').trigger('click')
    expect(wrapper.find('[data-test="create-room-dialog"]').exists()).toBe(true)

    await wrapper.find('[data-test="submit-create"]').trigger('click')
    await Promise.resolve()
    await Promise.resolve()

    expect(mocks.createRoom).toHaveBeenCalledWith({ name: '新聊天室', is_public: true })
    expect(wrapper.find('[data-test="create-room-dialog"]').exists()).toBe(false)
  })

  it('given create-room submission fails will keep the dialog open', async () => {
    mocks.createRoom.mockResolvedValue(false)
    const wrapper = mountView()
    await wrapper.find('[aria-label="建立聊天室"]').trigger('click')

    await wrapper.find('[data-test="submit-create"]').trigger('click')
    await Promise.resolve()
    await Promise.resolve()

    expect(wrapper.find('[data-test="create-room-dialog"]').exists()).toBe(true)
  })

  it('given the pagination control fires change will forward it to changePage', async () => {
    mocks.useChatRoomList.mockReturnValue(
      createListState([createRoom({ id: 1 }), createRoom({ id: 2 })]),
    )
    const wrapper = mountView()

    await wrapper.find('[data-test="page-change"]').trigger('click')

    expect(mocks.changePage).toHaveBeenCalledWith(2)
  })
})
