import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { describe, expect, it } from 'vitest'
import BaseListToolbar from './BaseListToolbar.vue'

const iconStubs = {
  ElIcon: defineComponent({ template: '<span><slot /></span>' }),
  IEpClose: true,
  IEpGrid: true,
  IEpList: true,
  IEpSearch: true,
}

describe('BaseListToolbar', () => {
  it('輸入、Enter 與搜尋按鈕 emit 正確契約且名稱完整', async () => {
    const wrapper = mount(BaseListToolbar, {
      props: { keyword: '', showViewMode: false },
      global: { stubs: iconStubs },
    })
    const input = wrapper.get('input[aria-label="搜尋關鍵字"]')

    await input.setValue('關鍵字')
    await input.trigger('keyup.enter')
    await wrapper.get('button[aria-label="搜尋"]').trigger('click')

    expect(wrapper.emitted('update:keyword')?.[0]).toEqual(['關鍵字'])
    expect(wrapper.emitted('search')).toHaveLength(2)
  })

  it('清除同時清空 keyword 並搜尋，grid/list emit 檢視模式', async () => {
    const wrapper = mount(BaseListToolbar, {
      props: { keyword: '既有', viewMode: 'list' },
      global: { stubs: iconStubs },
    })

    await wrapper.get('button[aria-label="清除搜尋"]').trigger('click')
    await wrapper.get('button[aria-label="網格檢視"]').trigger('click')
    await wrapper.get('button[aria-label="列表檢視"]').trigger('click')

    expect(wrapper.emitted('update:keyword')?.[0]).toEqual([''])
    expect(wrapper.emitted('search')).toHaveLength(1)
    expect(wrapper.emitted('update:viewMode')).toEqual([['grid'], ['list']])
  })

  it('保留 root attrs 與 append/actions/bottom slots', () => {
    const wrapper = mount(BaseListToolbar, {
      attrs: { 'data-test': 'toolbar-root' },
      props: { keyword: '' },
      slots: {
        actions: '<span>actions</span>',
        bottom: '<span>bottom</span>',
        'search-append': '<span>append</span>',
      },
      global: { stubs: iconStubs },
    })

    expect(wrapper.get('[data-test="toolbar-root"]').text()).toContain('actions')
    expect(wrapper.text()).toContain('append')
    expect(wrapper.text()).toContain('bottom')
  })
})
