import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import AdminNoteReviewView from './AdminNoteReviewView.vue'

const ElTabsStub = defineComponent({
  name: 'ElTabs',
  inheritAttrs: false,
  props: { modelValue: String },
  emits: {
    'update:modelValue': (value: string): boolean => value.length > 0,
  },
  setup(props, { attrs, emit, slots }) {
    return () =>
      h('section', { ...attrs, 'data-value': props.modelValue }, [
        slots.default?.(),
        h('button', {
          'data-test': 'public-tab',
          onClick: () => emit('update:modelValue', 'public'),
        }),
      ])
  },
})

const ElTabPaneStub = defineComponent({
  name: 'ElTabPane',
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

describe('AdminNoteReviewView', () => {
  it('組合審核佇列與公開筆記分頁', async () => {
    const wrapper = mount(AdminNoteReviewView, {
      global: {
        stubs: {
          AdminNotePublicList: defineComponent({
            setup() {
              return () => h('div', { 'data-test': 'public' })
            },
          }),
          AdminNoteReviewQueue: defineComponent({
            setup() {
              return () => h('div', { 'data-test': 'pending' })
            },
          }),
          BasePageHeader: true,
          ElTabPane: ElTabPaneStub,
          ElTabs: ElTabsStub,
        },
      },
    })

    expect(wrapper.find('[aria-label="筆記管理分頁"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="pending"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="public"]').exists()).toBe(true)
    expect(wrapper.get('[aria-label="筆記管理分頁"]').attributes('data-value')).toBe('pending')
    await wrapper.get('[data-test="public-tab"]').trigger('click')
    expect(wrapper.get('[aria-label="筆記管理分頁"]').attributes('data-value')).toBe('public')
  })
})
