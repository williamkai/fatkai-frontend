import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import type { Invite } from '../types'
import DateInviteEditDialog from './DateInviteEditDialog.vue'

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: ref('bottom'),
    pickerPopperOptions: {},
  }),
}))

const BaseFormDialogStub = defineComponent({
  props: {
    modelValue: { type: Boolean, required: true },
  },
  emits: ['confirm', 'update:modelValue'],
  setup(props, { emit, slots }) {
    return () =>
      props.modelValue
        ? h('div', [
            slots.default?.(),
            h('button', { 'data-test': 'confirm-dialog', onClick: () => emit('confirm') }),
          ])
        : null
  },
})

const ElFormStub = defineComponent({
  setup(_, { expose, slots }) {
    expose({
      validate: async (callback: (valid: boolean) => void): Promise<void> => callback(true),
    })
    return () => h('form', slots.default?.())
  },
})

const ValueInputStub = defineComponent({
  inheritAttrs: false,
  props: { modelValue: { type: String, default: '' } },
  emits: ['update:modelValue'],
  setup(props, { attrs, emit }) {
    return () =>
      h('input', {
        ...attrs,
        value: props.modelValue,
        onInput: (event: Event) =>
          emit('update:modelValue', (event.target as HTMLInputElement).value),
      })
  },
})

const PassthroughStub = defineComponent({
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

function createInvite(overrides: Partial<Invite> = {}): Invite {
  return {
    id: 7,
    title: '週末約會',
    status: 'open',
    available_start_at: '2026-10-10T12:00:00Z',
    available_end_at: '2026-10-12T12:00:00Z',
    expires_at: '2026-10-09T12:00:00Z',
    finalized_date: null,
    finalized_period: null,
    style: 'normal',
    style_extra: null,
    locations: [],
    guests: [],
    created_at: '2026-09-18T00:00:00Z',
    updated_at: '2026-09-18T00:00:00Z',
    ...overrides,
  }
}

function mountDialog(invite: Invite = createInvite()): VueWrapper {
  return mount(DateInviteEditDialog, {
    props: { invite, modelValue: true },
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElDatePicker: ValueInputStub,
        ElForm: ElFormStub,
        ElFormItem: PassthroughStub,
        ElInput: ValueInputStub,
      },
    },
  })
}

describe('DateInviteEditDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('直接帶入詳情頁已有的邀請資料', async () => {
    const invite = createInvite()
    const wrapper = mountDialog(invite)
    await wrapper.vm.$nextTick()

    expect(wrapper.get('[data-test="invite-title"]').element).toHaveProperty('value', invite.title)
    expect(wrapper.get('[data-test="invite-start-date"]').element).toHaveProperty(
      'value',
      toTpeCalendarDateYmd(invite.available_start_at),
    )
    expect(wrapper.get('[data-test="invite-end-date"]').element).toHaveProperty(
      'value',
      toTpeCalendarDateYmd(invite.available_end_at),
    )
  })

  it('驗證後只送出 PATCH 所需資料', async () => {
    const wrapper = mountDialog()
    await wrapper.vm.$nextTick()
    await wrapper.get('[data-test="invite-title"]').setValue('更新後約會')
    await wrapper.get('[data-test="invite-start-date"]').setValue('2099-01-10')
    await wrapper.get('[data-test="invite-end-date"]').setValue('2099-01-12')
    await wrapper.get('[data-test="confirm-dialog"]').trigger('click')

    expect(wrapper.emitted('submit')).toEqual([
      [
        {
          title: '更新後約會',
          available_start_at: '2099-01-10T00:00:00+08:00',
          available_end_at: '2099-01-12T23:59:59+08:00',
        },
      ],
    ])
  })

  it('UTC 前一日的時間仍以台北曆日回填', async () => {
    const wrapper = mountDialog(createInvite({ available_start_at: '2026-10-09T16:00:00Z' }))
    await wrapper.vm.$nextTick()

    expect(wrapper.get('[data-test="invite-start-date"]').element).toHaveProperty(
      'value',
      '2026-10-10',
    )
  })
})
