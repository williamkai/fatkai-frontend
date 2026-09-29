import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createElFormStub,
  ElButtonStub,
  ElFormItemStub,
  ElRadioButtonStub,
  ElRadioGroupStub,
} from '../test/componentStubs'
import type { Invite, InviteLocationInput } from '../types'
import DateInviteCreateView from './DateInviteCreateView.vue'

const mocks = vi.hoisted(() => ({
  createInvite: vi.fn(),
  error: vi.fn(),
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

vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error },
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
        ElButton: ElButtonStub,
        ElDatePicker: ElDatePickerStub,
        ElForm: { template: '<form><slot /></form>' },
        ElFormItem: { template: '<div><slot /></div>' },
        ElIcon: true,
        ElInput: true,
        ElInputNumber: true,
        ElRadioButton: true,
        ElRadioGroup: true,
        LocationMultiSelect: true,
        'i-ep-arrow-left': true,
      },
    },
  })
}

const ElInputNumberStub = defineComponent({
  name: 'ElInputNumber',
  props: { modelValue: { type: Number, default: 0 } },
  emits: ['update:modelValue'],
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'expires-input',
        onClick: () => emit('update:modelValue', 14),
      })
  },
})

const LocationMultiSelectStub = defineComponent({
  name: 'LocationMultiSelect',
  props: {
    modelValue: { type: Array as () => InviteLocationInput[], default: () => [] },
    options: { type: Array, default: () => [] },
  },
  emits: ['update:modelValue'],
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'pick-locations',
        onClick: () => emit('update:modelValue', [{ location_id: 1 }] as InviteLocationInput[]),
      })
  },
})

function createCuteStepsEditorStub(isValid: boolean): ReturnType<typeof defineComponent> {
  return defineComponent({
    name: 'CuteStepsEditor',
    props: { modelValue: { type: Object, required: true } },
    setup(_, { expose }) {
      expose({ isValid })
      return () => h('div', { 'data-test': 'cute-steps-editor' })
    },
  })
}

function mountSubmitView(
  options: { validateResult?: boolean; cuteValid?: boolean } = {},
): VueWrapper {
  const { validateResult = true, cuteValid = true } = options
  return mount(DateInviteCreateView, {
    global: {
      stubs: {
        BaseLoading: true,
        BasePageHeader: true,
        ElButton: ElButtonStub,
        ElDatePicker: ElDatePickerStub,
        ElForm: createElFormStub(validateResult),
        ElFormItem: ElFormItemStub,
        ElIcon: true,
        ElInput: true,
        ElInputNumber: ElInputNumberStub,
        ElRadioButton: ElRadioButtonStub,
        ElRadioGroup: ElRadioGroupStub,
        LocationMultiSelect: LocationMultiSelectStub,
        CuteStepsEditor: createCuteStepsEditorStub(cuteValid),
        'i-ep-arrow-left': true,
      },
    },
  })
}

async function fillDates(wrapper: VueWrapper): Promise<void> {
  const pickers = wrapper.findAllComponents(ElDatePickerStub)
  pickers[0]?.vm.$emit('update:modelValue', '2099-01-10')
  pickers[1]?.vm.$emit('update:modelValue', '2099-01-12')
  await wrapper.vm.$nextTick()
}

function createInviteResult(overrides: Partial<Invite> = {}): Invite {
  return {
    id: 99,
    title: '週末約會',
    status: 'open',
    available_start_at: '2099-01-10T00:00:00.000Z',
    available_end_at: '2099-01-12T23:59:59.000Z',
    expires_at: '2099-01-17T00:00:00.000Z',
    finalized_date: null,
    finalized_period: null,
    style: 'normal',
    style_extra: null,
    locations: [],
    guests: [],
    created_at: '2026-09-01T00:00:00Z',
    updated_at: '2026-09-01T00:00:00Z',
    ...overrides,
  }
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

  it('點擊「返回約會邀請列表」導向邀請首頁', async () => {
    const wrapper = mountView()

    const backButton = wrapper.findAll('button').find((b) => b.text().includes('返回約會邀請列表'))
    await backButton?.trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({ name: 'DateInviteHome' })
  })

  describe('handleSubmit', () => {
    function submitButton(wrapper: VueWrapper): ReturnType<typeof wrapper.findAll>[number] {
      const button = wrapper.findAll('button').find((b) => b.text() === '建立任務')
      if (!button) throw new Error('submit button not found')
      return button
    }

    it('表單驗證失敗時不呼叫 createInvite', async () => {
      const wrapper = mountSubmitView({ validateResult: false })
      await fillDates(wrapper)

      await submitButton(wrapper).trigger('click')

      expect(mocks.createInvite).not.toHaveBeenCalled()
      expect(mocks.push).not.toHaveBeenCalled()
    })

    it('驗證通過但未勾選地點：仍委派 createInvite（提示在 composable），不導頁', async () => {
      mocks.createInvite.mockResolvedValue(null)
      const wrapper = mountSubmitView()
      await fillDates(wrapper)

      await submitButton(wrapper).trigger('click')

      expect(mocks.createInvite).toHaveBeenCalledWith(
        expect.objectContaining({ locations: [] }),
        expect.anything(),
      )
      expect(mocks.push).not.toHaveBeenCalled()
    })

    it('填完必要欄位後成功建立，並導向新任務詳情頁', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-09-01T00:00:00.000Z'))
      mocks.createInvite.mockResolvedValue(createInviteResult({ id: 42 }))
      const wrapper = mountSubmitView()
      await fillDates(wrapper)
      await wrapper.get('[data-test="pick-locations"]').trigger('click')
      await wrapper.get('[data-test="expires-input"]').trigger('click')

      await submitButton(wrapper).trigger('click')

      expect(mocks.createInvite).toHaveBeenCalledWith(
        expect.objectContaining({
          title: '',
          locations: [{ location_id: 1 }],
          style: 'normal',
          style_extra: null,
          available_start_at: '2099-01-10T00:00:00+08:00',
          available_end_at: '2099-01-12T23:59:59+08:00',
          expires_at: new Date('2026-09-15T00:00:00.000Z').toISOString(),
        }),
        expect.anything(),
      )
      expect(mocks.push).toHaveBeenCalledWith({ name: 'DateInviteDetail', params: { id: 42 } })
      vi.useRealTimers()
    })

    it('createInvite 失敗時不導頁', async () => {
      mocks.createInvite.mockResolvedValue(null)
      const wrapper = mountSubmitView()
      await fillDates(wrapper)
      await wrapper.get('[data-test="pick-locations"]').trigger('click')

      await submitButton(wrapper).trigger('click')

      expect(mocks.push).not.toHaveBeenCalled()
    })

    it('cute 風格但對話步驟未完成：把 isCuteStepsValid=false 交給 createInvite 驗證', async () => {
      mocks.createInvite.mockResolvedValue(null)
      const wrapper = mountSubmitView({ cuteValid: false })
      await fillDates(wrapper)
      await wrapper.get('[data-test="pick-locations"]').trigger('click')
      await wrapper.get('[data-value="cute"]').trigger('click')

      await submitButton(wrapper).trigger('click')

      expect(mocks.createInvite).toHaveBeenCalledWith(expect.objectContaining({ style: 'cute' }), {
        isCuteStepsValid: false,
      })
    })

    it('cute 風格且對話步驟完成時建立任務並帶上 style_extra', async () => {
      mocks.createInvite.mockResolvedValue(createInviteResult({ style: 'cute' }))
      const wrapper = mountSubmitView({ cuteValid: true })
      await fillDates(wrapper)
      await wrapper.get('[data-test="pick-locations"]').trigger('click')
      await wrapper.get('[data-value="cute"]').trigger('click')

      await submitButton(wrapper).trigger('click')

      expect(mocks.createInvite).toHaveBeenCalledWith(
        expect.objectContaining({
          style: 'cute',
          style_extra: expect.objectContaining({ steps: expect.any(Array) }),
        }),
        { isCuteStepsValid: true },
      )
    })

    it('isSaving 為 true 時點擊建立不會呼叫 createInvite', async () => {
      mocks.useDateInviteEditor.mockReturnValue({
        createInvite: mocks.createInvite,
        isLoadingOptions: ref(false),
        isSaving: ref(true),
        locationOptions: ref([]),
      })
      const wrapper = mountSubmitView()
      await fillDates(wrapper)
      await wrapper.get('[data-test="pick-locations"]').trigger('click')

      await submitButton(wrapper).trigger('click')

      expect(mocks.createInvite).not.toHaveBeenCalled()
    })
  })
})
