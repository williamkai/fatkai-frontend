import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import BaseSelectorDrawer from './BaseSelectorDrawer.vue'

const DrawerStub = defineComponent({
  name: 'ElDrawer',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

function mountDrawer(): ReturnType<typeof mount> {
  return mount(BaseSelectorDrawer, {
    props: { visible: true, title: '選擇項目', closeLabel: '關閉選擇' },
    slots: {
      title: '標題內容',
      toolbar: '<div data-test="toolbar">工具列</div>',
      default: '<p data-test="body">內容</p>',
    },
    global: { stubs: { ElDrawer: DrawerStub, ElIcon: true, 'i-ep-close': true } },
  })
}

describe('BaseSelectorDrawer', () => {
  it('渲染標題、工具列與內容 slots', () => {
    const wrapper = mountDrawer()

    expect(wrapper.get('h2').text()).toContain('標題內容')
    expect(wrapper.get('[data-test="toolbar"]').text()).toBe('工具列')
    expect(wrapper.get('[data-test="body"]').text()).toBe('內容')
  })

  it('關閉鈕使用 closeLabel 並 emit update:visible=false', async () => {
    const wrapper = mountDrawer()
    const closeButton = wrapper.get('button[aria-label="關閉選擇"]')

    expect(closeButton.attributes('type')).toBe('button')
    await closeButton.trigger('click')

    expect(wrapper.emitted('update:visible')).toEqual([[false]])
  })
})
