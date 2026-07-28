import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import BaseFormDialog from './BaseFormDialog.vue'

const DialogStub = defineComponent({
  props: {
    modelValue: { type: Boolean, required: true },
    title: { type: String, required: true },
  },
  emits: ['update:model-value', 'close'],
  setup(_, { slots }) {
    return () =>
      h('section', [
        slots.header?.({ titleId: 'dialog-title', titleClass: 'title' }),
        slots.default?.(),
        slots.footer?.(),
      ])
  },
})

const ButtonStub = defineComponent({
  inheritAttrs: false,
  props: {
    loading: { type: Boolean, default: false },
  },
  setup(props, { attrs, slots }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          'data-loading': String(props.loading),
        },
        slots.default?.(),
      )
  },
})

describe('BaseFormDialog', () => {
  it('渲染 title／slots，取消同時 emit cancel 與關閉 v-model', async () => {
    const wrapper = mount(BaseFormDialog, {
      props: {
        modelValue: true,
        title: '編輯資料',
      },
      slots: {
        default: '<p>表單內容</p>',
        footer: '<span>補充文字</span>',
      },
      global: {
        stubs: {
          ElButton: ButtonStub,
          ElDialog: DialogStub,
        },
      },
    })

    expect(wrapper.get('#dialog-title').text()).toBe('編輯資料')
    expect(wrapper.text()).toContain('表單內容')
    expect(wrapper.text()).toContain('補充文字')
    await wrapper.findAll('button')[0]!.trigger('click')

    expect(wrapper.emitted('cancel')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })

  it('確認按鈕反映 loading 並 emit confirm', async () => {
    const wrapper = mount(BaseFormDialog, {
      props: {
        modelValue: true,
        title: '新增',
        loading: true,
        confirmText: '儲存',
      },
      global: {
        stubs: {
          ElButton: ButtonStub,
          ElDialog: DialogStub,
        },
      },
    })
    const buttons = wrapper.findAll('button')

    expect(buttons[0]!.attributes('disabled')).toBeDefined()
    expect(buttons[1]!.attributes('data-loading')).toBe('true')
    await buttons[1]!.trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
  })
})
