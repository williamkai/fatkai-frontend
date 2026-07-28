import { defineComponent, h } from 'vue'

export const PassthroughStub = defineComponent({
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

export const ElFormStub = defineComponent({
  name: 'ElForm',
  props: {
    model: { type: Object, required: true },
    rules: { type: Object, required: true },
  },
  setup(_, { expose, slots }) {
    expose({
      validate: async (): Promise<boolean> => true,
    })
    return () => h('form', slots.default?.())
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

export const ElButtonStub = defineComponent({
  name: 'ElButton',
  inheritAttrs: false,
  props: {
    loading: { type: Boolean, default: false },
    nativeType: { type: String, default: 'button' },
  },
  setup(props, { attrs, slots }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          'data-loading': String(props.loading),
          disabled: props.loading,
          type: props.nativeType,
        },
        slots.default?.(),
      )
  },
})

export const RouterLinkStub = defineComponent({
  name: 'RouterLink',
  inheritAttrs: false,
  props: {
    to: { type: [String, Object], required: true },
  },
  setup(props, { attrs, slots }) {
    return () =>
      h(
        'a',
        {
          ...attrs,
          'data-to': typeof props.to === 'string' ? props.to : JSON.stringify(props.to),
        },
        slots.default?.(),
      )
  },
})

export function createTurnstileFieldStub(onReset: () => void) {
  return defineComponent({
    name: 'TurnstileField',
    props: {
      modelValue: { type: String, required: true },
      size: { type: String, default: 'normal' },
    },
    emits: ['update:modelValue'],
    setup(_, { expose }) {
      expose({
        reset: onReset,
      })
      return () => h('div', { 'data-test': 'turnstile-field' })
    },
  })
}
