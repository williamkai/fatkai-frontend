import { defineComponent, h, ref } from 'vue'

export const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

export const BaseLoadingStub = defineComponent({
  name: 'BaseLoading',
  props: { active: Boolean },
  setup(props) {
    return () => (props.active ? h('div', { 'data-test': 'loading' }, 'loading') : null)
  },
})

export const BaseListItemStub = defineComponent({
  name: 'BaseListItem',
  setup(_, { slots }) {
    return () => h('div', [slots.prefix?.(), slots.default?.(), slots.suffix?.()])
  },
})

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
    opened: (): boolean => true,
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
        h(
          'button',
          {
            'data-test': 'opened',
            onClick: () => emit('opened'),
          },
          'opened',
        ),
      ])
  },
})

export const ElInputStub = defineComponent({
  name: 'ElInput',
  inheritAttrs: false,
  props: {
    modelValue: { required: false },
    placeholder: String,
    disabled: Boolean,
    type: String,
  },
  emits: {
    'update:modelValue': (value: unknown): boolean => value !== Symbol.for('invalid'),
  },
  setup(props, { attrs, emit, expose }) {
    const inputRef = ref<HTMLInputElement | null>(null)
    expose({ focus: (): void => inputRef.value?.focus() })
    return () =>
      h('input', {
        ...attrs,
        ref: inputRef,
        'data-placeholder': props.placeholder,
        disabled: props.disabled,
        type: props.type === 'password' ? 'password' : 'text',
        value: String(props.modelValue ?? ''),
        onInput: (event: Event) =>
          emit('update:modelValue', (event.target as HTMLInputElement).value),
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

export const ElButtonStub = defineComponent({
  name: 'ElButton',
  inheritAttrs: false,
  props: {
    loading: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    type: String,
  },
  emits: ['click'],
  setup(props, { attrs, emit, slots }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          'data-loading': String(props.loading),
          'data-type': props.type,
          disabled: props.loading || props.disabled,
          type: 'button',
          onClick: () => emit('click'),
        },
        slots.default?.(),
      )
  },
})
