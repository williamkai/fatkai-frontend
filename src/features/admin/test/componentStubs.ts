import { defineComponent, h } from 'vue'

export const SlotStub = defineComponent({
  name: 'SlotStub',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

export function createTableColumnStub<TRow extends object>(
  row: TRow,
): ReturnType<typeof defineComponent> {
  return defineComponent({
    name: 'ElTableColumn',
    setup(_, { slots }) {
      return () => h('div', slots.default?.({ row }))
    },
  })
}

export const ElButtonStub = defineComponent({
  name: 'ElButton',
  inheritAttrs: false,
  props: {
    disabled: Boolean,
    loading: Boolean,
  },
  setup(props, { attrs, slots }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          'data-loading': props.loading,
          disabled: props.disabled,
        },
        slots.default?.(),
      )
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

export const BasePaginationStub = defineComponent({
  name: 'BasePagination',
  emits: {
    change: (page: number): boolean => page > 0,
    'update:currentPage': (page: number): boolean => page > 0,
  },
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'pagination',
        onClick: () => {
          emit('update:currentPage', 2)
          emit('change', 2)
        },
      })
  },
})
