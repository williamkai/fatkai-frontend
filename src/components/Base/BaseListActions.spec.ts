import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { describe, expect, it } from 'vitest'
import BaseListActions from './BaseListActions.vue'

describe('BaseListActions', () => {
  it('編輯／刪除按鈕具名稱、type 並 emit', async () => {
    const wrapper = mount(BaseListActions, {
      global: {
        stubs: {
          ElIcon: defineComponent({ template: '<span><slot /></span>' }),
          IEpDelete: true,
          IEpEdit: true,
        },
      },
    })

    await wrapper.get('button[aria-label="編輯"]').trigger('click')
    await wrapper.get('button[aria-label="刪除"]').trigger('click')

    expect(wrapper.emitted('edit')).toHaveLength(1)
    expect(wrapper.emitted('delete')).toHaveLength(1)
  })

  it('showDelete=false 僅保留編輯', () => {
    const wrapper = mount(BaseListActions, {
      props: { showDelete: false },
      global: { stubs: { ElIcon: true, IEpEdit: true } },
    })
    expect(wrapper.findAll('button')).toHaveLength(1)
    expect(wrapper.get('button').attributes('type')).toBe('button')
  })
})
