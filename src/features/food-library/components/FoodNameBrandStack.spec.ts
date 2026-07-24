import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import FoodNameBrandStack from './FoodNameBrandStack.vue'

const FoodNameDisplayStub = defineComponent({
  name: 'FoodNameDisplay',
  props: {
    lines: { type: Number, required: true },
    maxEm: { type: Number, required: true },
    name: { type: String, required: true },
  },
  setup(props) {
    return () => h('span', props.name)
  },
})

describe('FoodNameBrandStack', () => {
  it('將名稱與顯示設定傳給名稱元件，並顯示品牌標籤', () => {
    const wrapper = mount(FoodNameBrandStack, {
      props: { name: '希臘優格', brand: 'Kai Foods', lines: 1, maxEm: 12 },
      global: { stubs: { FoodNameDisplay: FoodNameDisplayStub } },
    })
    const nameDisplay = wrapper.findComponent(FoodNameDisplayStub)

    expect(nameDisplay.props()).toMatchObject({ name: '希臘優格', lines: 1, maxEm: 12 })
    expect(wrapper.get('span[title="Kai Foods"]').text()).toBe('Kai Foods')
  })

  it('沒有品牌時不渲染空白品牌標籤', () => {
    const wrapper = mount(FoodNameBrandStack, {
      props: { name: '希臘優格', brand: null },
      global: { stubs: { FoodNameDisplay: FoodNameDisplayStub } },
    })

    expect(wrapper.find('span[title]').exists()).toBe(false)
  })
})
