import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BaseListItem from './BaseListItem.vue'

describe('BaseListItem', () => {
  it('依 slot 是否存在渲染 prefix、內容與 suffix 區域', () => {
    const full = mount(BaseListItem, {
      slots: {
        prefix: '<span data-test="prefix">P</span>',
        default: '<span data-test="content">內容</span>',
        suffix: '<button data-test="suffix">操作</button>',
      },
    })

    expect(full.get('[data-test="prefix"]').text()).toBe('P')
    expect(full.get('[data-test="content"]').text()).toBe('內容')
    expect(full.get('[data-test="suffix"]').text()).toBe('操作')

    const contentOnly = mount(BaseListItem, {
      slots: {
        default: '只有內容',
      },
    })
    expect(contentOnly.text()).toBe('只有內容')
    expect(contentOnly.find('[data-test="prefix"]').exists()).toBe(false)
  })
})
