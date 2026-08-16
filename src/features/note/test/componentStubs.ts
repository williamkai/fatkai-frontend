import { defineComponent, h } from 'vue'

/** CommentForm.vue 一律用 `type="textarea"`，直接用 textarea 呈現，不用另外分支判斷 type。 */
export const ElInputStub = defineComponent({
  name: 'ElInput',
  inheritAttrs: false,
  props: {
    modelValue: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  setup(props, { attrs, emit }) {
    return () =>
      h('textarea', {
        ...attrs,
        value: props.modelValue,
        onInput: (event: Event) => {
          emit('update:modelValue', (event.target as HTMLTextAreaElement).value)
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

export const ElButtonStub = defineComponent({
  name: 'ElButton',
  inheritAttrs: false,
  props: {
    loading: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
  },
  setup(props, { attrs, slots }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          'data-loading': String(props.loading),
          disabled: props.loading || props.disabled,
          type: 'button',
        },
        slots.default?.(),
      )
  },
})
