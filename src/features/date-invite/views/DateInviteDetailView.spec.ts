import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Invite, UpdateInviteData } from '../types'
import DateInviteDetailView from './DateInviteDetailView.vue'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  updateInvite: vi.fn(),
  useDateInviteDetail: vi.fn(),
}))

vi.mock('../composables/useDateInviteDetail', () => ({
  useDateInviteDetail: mocks.useDateInviteDetail,
}))

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { id: '7' } }),
  useRouter: () => ({ push: mocks.push }),
}))

const PassthroughStub = defineComponent({
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const ElButtonStub = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h('button', attrs, slots.default?.())
  },
})

const DateInviteEditDialogStub = defineComponent({
  props: {
    modelValue: { type: Boolean, required: true },
  },
  emits: ['update:modelValue', 'submit'],
  setup(props, { emit }) {
    const payload: UpdateInviteData = {
      title: '更新後約會',
      available_start_at: '2099-01-10T00:00:00.000Z',
      available_end_at: '2099-01-12T23:59:59.000Z',
    }
    return () =>
      props.modelValue
        ? h('button', { 'data-test': 'dialog-submit', onClick: () => emit('submit', payload) })
        : null
  },
})

function createInvite(status: Invite['status'] = 'open'): Invite {
  return {
    id: 7,
    title: '週末約會',
    status,
    available_start_at: '2026-10-10T00:00:00+08:00',
    available_end_at: '2026-10-12T23:59:59+08:00',
    expires_at: '2026-10-09T23:59:59+08:00',
    finalized_date: status === 'finalized' ? '2026-10-11' : null,
    finalized_period: status === 'finalized' ? 'evening' : null,
    style: 'normal',
    style_extra: null,
    locations: [],
    guests: [],
    created_at: '2026-09-18T00:00:00Z',
    updated_at: '2026-09-18T00:00:00Z',
  }
}

function mountView(): ReturnType<typeof mount> {
  return mount(DateInviteDetailView, {
    global: {
      stubs: {
        BaseCard: PassthroughStub,
        BaseLoading: true,
        BasePageHeader: PassthroughStub,
        DateInviteEditDialog: DateInviteEditDialogStub,
        ElButton: ElButtonStub,
        ElDatePicker: true,
        ElForm: PassthroughStub,
        ElFormItem: PassthroughStub,
        ElIcon: true,
        ElRadioButton: PassthroughStub,
        ElRadioGroup: PassthroughStub,
        ElTag: PassthroughStub,
        GuestStatusTag: true,
      },
    },
  })
}

function useDetailState(invite: Invite): void {
  mocks.updateInvite.mockResolvedValue(true)
  mocks.useDateInviteDetail.mockReturnValue({
    addGuest: vi.fn(),
    finalizeInvite: vi.fn(),
    invite: ref(invite),
    isLoading: ref(false),
    isSaving: ref(false),
    removeGuest: vi.fn(),
    updateInvite: mocks.updateInvite,
  })
}

describe('DateInviteDetailView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useDetailState(createInvite())
  })

  it('沿用詳情資料開啟 Dialog，儲存時只呼叫 update，不切換路由', async () => {
    const wrapper = mountView()

    await wrapper.get('[data-test="edit-invite"]').trigger('click')
    await wrapper.get('[data-test="dialog-submit"]').trigger('click')

    expect(mocks.updateInvite).toHaveBeenCalledWith({
      title: '更新後約會',
      available_start_at: '2099-01-10T00:00:00.000Z',
      available_end_at: '2099-01-12T23:59:59.000Z',
    })
    expect(mocks.push).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="dialog-submit"]').exists()).toBe(false)
  })

  it('已定案邀請不顯示編輯入口', () => {
    useDetailState(createInvite('finalized'))
    const wrapper = mountView()

    expect(wrapper.find('[data-test="edit-invite"]').exists()).toBe(false)
  })
})
