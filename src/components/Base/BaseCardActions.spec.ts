import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { describe, expect, it } from 'vitest'
import BaseCardActions from './BaseCardActions.vue'

describe('BaseCardActions', () => {
  it('編輯／刪除按鈕具名稱、type 並 emit', async () => {
    const wrapper = mount(BaseCardActions, {
      global: {
        stubs: {
          ElIcon: defineComponent({ template: '<span><slot /></span>' }),
          IEpDelete: true,
          IEpEdit: true,
        },
      },
    })

    for (const label of ['編輯', '刪除']) {
      const button = wrapper.get(`button[aria-label="${label}"]`)
      expect(button.attributes('type')).toBe('button')
      await button.trigger('click')
    }

    expect(wrapper.emitted('edit')).toHaveLength(1)
    expect(wrapper.emitted('delete')).toHaveLength(1)
  })

  it('showDelete=false 隱藏刪除', () => {
    const wrapper = mount(BaseCardActions, {
      props: { showDelete: false },
      global: { stubs: { ElIcon: true, IEpEdit: true } },
    })
    expect(wrapper.find('button[aria-label="刪除"]').exists()).toBe(false)
  })

  it('showEdit=false 隱藏編輯', () => {
    const wrapper = mount(BaseCardActions, {
      props: { showEdit: false },
      global: { stubs: { ElIcon: true, IEpDelete: true } },
    })
    expect(wrapper.find('button[aria-label="編輯"]').exists()).toBe(false)
  })
})
