import { defineComponent, h, inject, provide, type InjectionKey, type PropType } from 'vue'

/** 對齊 BaseFormDialog 實際行為：confirm 觸發 confirm 事件，close 同時關閉並觸發 close */
export const BaseFormDialogStub = defineComponent({
  name: 'BaseFormDialog',
  props: {
    modelValue: { type: Boolean, required: true },
    title: { type: String, required: true },
    loading: Boolean,
    confirmText: String,
  },
  emits: {
    'update:modelValue': (value: boolean): boolean => typeof value === 'boolean',
    confirm: (): boolean => true,
    close: (): boolean => true,
  },
  setup(props, { emit, slots }) {
    return () =>
      h('section', { 'data-test': 'form-dialog', 'data-title': props.title }, [
        slots.default?.(),
        h(
          'button',
          { 'data-test': 'confirm', disabled: props.loading, onClick: () => emit('confirm') },
          props.confirmText ?? 'confirm',
        ),
        h(
          'button',
          {
            'data-test': 'close',
            onClick: () => {
              emit('close')
              emit('update:modelValue', false)
            },
          },
          'close',
        ),
      ])
  },
})

export function createElFormStub(validateResult = true): ReturnType<typeof defineComponent> {
  return defineComponent({
    name: 'ElForm',
    props: {
      model: { type: Object as PropType<Record<string, unknown>>, required: true },
      rules: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
    },
    setup(_, { expose, slots }) {
      expose({
        clearValidate: (): void => undefined,
        validate: async (callback: (valid: boolean) => void): Promise<void> => {
          callback(validateResult)
        },
      })
      return () => h('form', slots.default?.())
    },
  })
}

export const ElFormItemStub = defineComponent({
  name: 'ElFormItem',
  props: {
    label: String,
    prop: String,
  },
  setup(props, { slots }) {
    return () =>
      h('label', { 'data-label': props.label, 'data-prop': props.prop }, slots.default?.())
  },
})

export const ElButtonStub = defineComponent({
  name: 'ElButton',
  inheritAttrs: false,
  props: {
    disabled: { type: Boolean, default: false },
    link: { type: Boolean, default: false },
    type: String,
  },
  emits: ['click'],
  setup(props, { attrs, emit, slots }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          'data-type': props.type,
          disabled: props.disabled,
          type: 'button',
          onClick: () => emit('click'),
        },
        slots.default?.(),
      )
  },
})

/** 只暴露 modelValue／disabledDate，讓測試能直接呼叫 props 拿到的 disabledDate 驗證邏輯，不需要真的渲染日曆 UI。 */
export const ElDatePickerStub = defineComponent({
  name: 'ElDatePicker',
  inheritAttrs: false,
  props: {
    modelValue: { type: Array as () => string[], default: () => [] },
    disabledDate: { type: Function as unknown as () => (date: Date) => boolean, required: false },
  },
  emits: ['update:modelValue'],
  setup(props, { attrs, emit }) {
    return () =>
      h('button', {
        ...attrs,
        'data-test': 'date-picker',
        'data-value': props.modelValue.join(','),
        type: 'button',
        onClick: () => emit('update:modelValue', ['2026-10-10', '2026-10-11']),
      })
  },
})

/** 比照 Element Plus 真實實作用 provide/inject 讓子項的點擊回傳到 group，而非依賴 scoped slot（模板是靜態子節點，非 scoped-slot 用法）。 */
const RadioGroupStubKey: InjectionKey<{ change: (value: unknown) => void }> =
  Symbol('ElRadioGroupStub')

export const ElRadioGroupStub = defineComponent({
  name: 'ElRadioGroup',
  props: {
    modelValue: { required: false },
  },
  emits: {
    'update:modelValue': (value: unknown): boolean => {
      void value
      return true
    },
  },
  setup(props, { emit, slots }) {
    provide(RadioGroupStubKey, { change: (value: unknown) => emit('update:modelValue', value) })
    return () =>
      h(
        'div',
        { 'data-test': 'radio-group', 'data-value': String(props.modelValue ?? '') },
        slots.default?.(),
      )
  },
})

export const ElAlertStub = defineComponent({
  name: 'ElAlert',
  props: {
    type: String,
  },
  setup(_, { slots }) {
    return () => h('div', { 'data-test': 'alert' }, slots.default?.())
  },
})

export const ElInputStub = defineComponent({
  name: 'ElInput',
  inheritAttrs: false,
  props: {
    modelValue: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  setup(props, { attrs, emit }) {
    return () =>
      h('input', {
        ...attrs,
        value: props.modelValue,
        onInput: (event: Event) => {
          emit('update:modelValue', (event.target as HTMLInputElement).value)
        },
      })
  },
})

export const ElCheckboxStub = defineComponent({
  name: 'ElCheckbox',
  inheritAttrs: false,
  props: {
    modelValue: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { attrs, emit, slots }) {
    return () =>
      h('label', [
        h('input', {
          ...attrs,
          type: 'checkbox',
          checked: props.modelValue,
          onChange: (event: Event) => {
            emit('update:modelValue', (event.target as HTMLInputElement).checked)
          },
        }),
        slots.default?.(),
      ])
  },
})

export const ElRadioStub = defineComponent({
  name: 'ElRadio',
  props: {
    value: { required: false },
  },
  setup(props, { slots }) {
    const group = inject(RadioGroupStubKey, null)
    return () =>
      h(
        'button',
        {
          'data-test': 'radio-option',
          'data-value': String(props.value ?? ''),
          type: 'button',
          onClick: () => group?.change(props.value),
        },
        slots.default?.(),
      )
  },
})

export const ElRadioButtonStub = defineComponent({
  name: 'ElRadioButton',
  props: {
    value: { required: false },
  },
  setup(props, { slots }) {
    const group = inject(RadioGroupStubKey, null)
    return () =>
      h(
        'button',
        {
          'data-test': 'radio-option',
          'data-value': String(props.value ?? ''),
          type: 'button',
          onClick: () => group?.change(props.value),
        },
        slots.default?.(),
      )
  },
})
