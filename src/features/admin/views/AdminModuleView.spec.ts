import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import AdminModuleView from './AdminModuleView.vue'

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
          'data-test': 'modules-tab',
          onClick: () => emit('update:modelValue', 'modules'),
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

describe('AdminModuleView', () => {
  it('組合審核與設定分頁，並提供分頁群組名稱', async () => {
    const wrapper = mount(AdminModuleView, {
      global: {
        stubs: {
          AdminModuleAudit: defineComponent({
            setup() {
              return () => h('div', { 'data-test': 'audit' })
            },
          }),
          AdminModuleSetting: defineComponent({
            setup() {
              return () => h('div', { 'data-test': 'setting' })
            },
          }),
          BasePageHeader: true,
          ElTabPane: ElTabPaneStub,
          ElTabs: ElTabsStub,
        },
      },
    })

    expect(wrapper.find('[aria-label="系統模組管理分頁"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="audit"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="setting"]').exists()).toBe(true)
    expect(wrapper.get('[aria-label="系統模組管理分頁"]').attributes('data-value')).toBe('audit')
    await wrapper.get('[data-test="modules-tab"]').trigger('click')
    expect(wrapper.get('[aria-label="系統模組管理分頁"]').attributes('data-value')).toBe('modules')
  })
})
