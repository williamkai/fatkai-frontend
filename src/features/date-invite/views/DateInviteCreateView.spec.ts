import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DateInviteCreateView from './DateInviteCreateView.vue'

const mocks = vi.hoisted(() => ({
  createInvite: vi.fn(),
  push: vi.fn(),
  useDateInviteEditor: vi.fn(),
}))

vi.mock('../composables/useDateInviteEditor', () => ({
  useDateInviteEditor: mocks.useDateInviteEditor,
}))

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: ref('bottom'),
    pickerPopperOptions: {},
  }),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({
    back: vi.fn(),
    push: mocks.push,
  }),
}))

const ElDatePickerStub = defineComponent({
  name: 'ElDatePicker',
  props: {
    disabledDate: { type: Function, default: undefined },
    modelValue: { type: [String, Array], default: undefined },
    placeholder: { type: String, default: '' },
    type: { type: String, default: 'date' },
  },
  emits: ['update:modelValue'],
  setup(props) {
    return () =>
      h('button', {
        'data-placeholder': props.placeholder,
        'data-test': 'date-picker',
        'data-type': props.type,
      })
  },
})

function mountView(): VueWrapper {
  return mount(DateInviteCreateView, {
    global: {
      stubs: {
        BaseLoading: true,
        BasePageHeader: true,
        ElButton: true,
        ElDatePicker: ElDatePickerStub,
        ElForm: { template: '<form><slot /></form>' },
        ElFormItem: { template: '<div><slot /></div>' },
        ElIcon: true,
        ElInput: true,
        ElInputNumber: true,
        LocationMultiSelect: true,
      },
    },
  })
}

describe('DateInviteCreateView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useDateInviteEditor.mockReturnValue({
      createInvite: mocks.createInvite,
      isLoadingOptions: ref(false),
      isSaving: ref(false),
      locationOptions: ref([]),
    })
  })

  it('以兩個單月日期選擇器呈現手機友善的可赴約區間', () => {
    const wrapper = mountView()
    const pickers = wrapper.findAllComponents(ElDatePickerStub)

    expect(pickers).toHaveLength(2)
    expect(pickers.every((picker) => picker.props('type') === 'date')).toBe(true)

    const fields = wrapper.get('[data-test="invite-date-fields"]')
    expect(fields.classes()).toContain('grid-cols-1')
    expect(fields.classes()).toContain('sm:grid-cols-2')
  })

  it('表單套用共用主題 class，讓 InputNumber 控制鈕跟隨暗色模式', () => {
    const wrapper = mountView()

    expect(wrapper.get('form').classes()).toContain('app-custom-form')
  })

  it('禁止過去日期，且開始日期晚於既有結束日期時自動夾齊區間', async () => {
    const wrapper = mountView()
    const pickers = wrapper.findAllComponents(ElDatePickerStub)
    const startDisabled = pickers[0]?.props('disabledDate') as (date: Date) => boolean
    const endDisabled = pickers[1]?.props('disabledDate') as (date: Date) => boolean

    const yesterday = new Date()
    yesterday.setHours(0, 0, 0, 0)
    yesterday.setDate(yesterday.getDate() - 1)
    expect(startDisabled(yesterday)).toBe(true)

    pickers[1]?.vm.$emit('update:modelValue', '2099-01-10')
    pickers[0]?.vm.$emit('update:modelValue', '2099-01-12')
    await wrapper.vm.$nextTick()

    const updatedPickers = wrapper.findAllComponents(ElDatePickerStub)
    expect(updatedPickers[1]?.props('modelValue')).toBe('2099-01-12')
    expect(endDisabled(new Date('2099-01-11T00:00:00'))).toBe(true)
    expect(endDisabled(new Date('2099-01-12T00:00:00'))).toBe(false)
  })
})
