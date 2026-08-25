import { defineComponent, h, inject, provide, type InjectionKey, type PropType } from 'vue'

export const SlotStub = defineComponent({
  name: 'SlotStub',
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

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
        slots.footer?.(),
        h(
          'button',
          {
            'data-test': 'confirm',
            disabled: props.loading,
            onClick: () => emit('confirm'),
          },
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
      model: {
        type: Object as PropType<Record<string, unknown>>,
        required: true,
      },
      rules: {
        type: Object as PropType<Record<string, unknown>>,
        default: () => ({}),
      },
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
      h('label', { 'data-label': props.label, 'data-prop': props.prop }, [
        props.label,
        slots.default?.(),
      ])
  },
})

export const ElInputStub = defineComponent({
  name: 'ElInput',
  props: {
    modelValue: { required: false },
    placeholder: String,
    disabled: Boolean,
    type: String,
  },
  emits: {
    'update:modelValue': (value: unknown): boolean => value !== Symbol.for('invalid'),
  },
  setup(props, { emit, slots }) {
    return () =>
      h('label', [
        h('input', {
          'data-placeholder': props.placeholder,
          disabled: props.disabled,
          value: String(props.modelValue ?? ''),
          onInput: (event: Event) =>
            emit('update:modelValue', (event.target as HTMLInputElement).value),
        }),
        slots.prefix?.(),
      ])
  },
})

export const ElInputNumberStub = defineComponent({
  name: 'ElInputNumber',
  props: {
    modelValue: { required: false },
    placeholder: String,
    min: Number,
    max: Number,
  },
  emits: {
    'update:modelValue': (value: unknown): boolean => value !== Symbol.for('invalid'),
  },
  setup(props, { emit }) {
    return () =>
      h('input', {
        'data-placeholder': props.placeholder,
        type: 'number',
        value: String(props.modelValue ?? ''),
        onInput: (event: Event) => {
          const raw = (event.target as HTMLInputElement).value
          emit('update:modelValue', raw === '' ? null : Number(raw))
        },
      })
  },
})

export const ElSelectStub = defineComponent({
  name: 'ElSelect',
  props: {
    modelValue: { required: false },
    placeholder: String,
    disabled: Boolean,
    clearable: Boolean,
  },
  emits: {
    'update:modelValue': (value: unknown): boolean => value !== Symbol.for('invalid'),
  },
  setup(props, { slots }) {
    return () =>
      h(
        'div',
        {
          'data-test': 'select',
          'data-placeholder': props.placeholder,
          'data-value': String(props.modelValue ?? ''),
          'data-disabled': props.disabled,
        },
        slots.default?.(),
      )
  },
})

export const ElOptionStub = defineComponent({
  name: 'ElOption',
  props: {
    label: { type: String, required: true },
    value: { required: false },
    disabled: Boolean,
  },
  setup(props) {
    return () =>
      h(
        'span',
        {
          'data-test': 'option',
          'data-label': props.label,
          'data-value': String(props.value ?? ''),
          'data-disabled': props.disabled,
        },
        props.label,
      )
  },
})

export const ElSwitchStub = defineComponent({
  name: 'ElSwitch',
  props: {
    modelValue: Boolean,
  },
  emits: {
    'update:modelValue': (value: boolean): boolean => typeof value === 'boolean',
  },
  setup(props, { emit }) {
    return () =>
      h('button', {
        'data-test': 'switch',
        'aria-pressed': props.modelValue,
        onClick: () => emit('update:modelValue', !props.modelValue),
      })
  },
})

export const ElPickerStub = defineComponent({
  name: 'ElPicker',
  inheritAttrs: false,
  props: {
    modelValue: { required: false },
  },
  emits: {
    'update:modelValue': (value: unknown): boolean => value !== Symbol.for('invalid'),
  },
  setup(props, { attrs }) {
    return () =>
      h('button', {
        ...attrs,
        'data-test': 'picker',
        'data-value': String(props.modelValue ?? ''),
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
        {
          'data-test': 'radio-group',
          'data-value': String(props.modelValue ?? ''),
        },
        slots.default?.(),
      )
  },
})

export const ElRadioStub = defineComponent({
  name: 'ElRadio',
  props: {
    value: { required: false },
    label: String,
  },
  setup(props, { slots }) {
    const group = inject(RadioGroupStubKey, null)
    return () =>
      h(
        'button',
        {
          'data-test': 'radio-option',
          'data-value': String(props.value ?? ''),
          onClick: () => group?.change(props.value),
        },
        slots.default?.() ?? props.label,
      )
  },
})
