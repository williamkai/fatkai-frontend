import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import FoodNameDisplay from './FoodNameDisplay.vue'

describe('FoodNameDisplay', () => {
  it('將結尾括號後綴獨立顯示，避免與主要名稱一起被截斷', () => {
    const wrapper = mount(FoodNameDisplay, {
      props: { name: '雞胸肉（去皮）' },
    })

    const labels = wrapper.findAll('span')
    const mainLabel = wrapper.get('span.min-w-0.truncate')
    const suffixLabel = wrapper.get('span.shrink-0')

    expect(labels).toHaveLength(2)
    expect(mainLabel.text()).toBe('雞胸肉')
    expect(suffixLabel.text()).toBe('（去皮）')
  })

  it('單行名稱沒有後綴時，以單一可截斷文字顯示', () => {
    const wrapper = mount(FoodNameDisplay, {
      props: { name: '超長食物名稱', lines: 1 },
    })

    const labels = wrapper.findAll('span')
    const label = wrapper.get('span.truncate')

    expect(labels).toHaveLength(1)
    expect(label.text()).toBe('超長食物名稱')
  })

  it('後綴太長時整段顯示並可換行，不會撐出容器', () => {
    const name = '便當(字長度問題字長度問題字長度問題字長度問題)'
    const wrapper = mount(FoodNameDisplay, { props: { name } })

    const labels = wrapper.findAll('span')
    expect(labels).toHaveLength(1)
    expect(labels[0]?.text()).toBe(name)
    expect(labels[0]?.classes()).toEqual(expect.arrayContaining(['line-clamp-2', 'wrap-anywhere']))
    expect(wrapper.attributes('title')).toBe(name)
  })
})
