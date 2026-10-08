import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { createFood } from '../test/fixtures'
import FoodMetaInfo from './FoodMetaInfo.vue'

const labels = { milk: '牛奶', egg: '蛋' }

describe('FoodMetaInfo', () => {
  it('allergens 為 null：顯示「未提供（不代表沒有）」，絕不能呈現成沒有過敏原', () => {
    const text = mount(FoodMetaInfo, { props: { food: createFood({ allergens: null }) } }).text()

    expect(text).toContain('未提供')
    expect(text).not.toContain('來源標示無')
  })

  it('allergens 為 []：顯示「來源標示無」，與 null 分開', () => {
    const text = mount(FoodMetaInfo, { props: { food: createFood({ allergens: [] }) } }).text()

    expect(text).toContain('來源標示無')
    expect(text).not.toContain('未提供')
  })

  it('allergens 有值：顯示中文標籤', () => {
    const text = mount(FoodMetaInfo, {
      props: { food: createFood({ allergens: ['milk', 'egg'] }), allergenLabels: labels },
    }).text()

    expect(text).toContain('牛奶、蛋')
  })

  it('有分類與咖啡因才顯示；咖啡因用「≤」表示可能是標示上限', () => {
    const wrapper = mount(FoodMetaInfo, {
      props: { food: createFood({ category_name: '飲料', caffeine: 20 }) },
    })
    expect(wrapper.text()).toContain('飲料')
    expect(wrapper.text()).toContain('咖啡因 ≤20mg')

    const empty = mount(FoodMetaInfo, { props: { food: createFood() } })
    expect(empty.text()).not.toContain('咖啡因')
  })

  it('咖啡因為 0 也要顯示（0 是確定值，不是未知）', () => {
    const text = mount(FoodMetaInfo, { props: { food: createFood({ caffeine: 0 }) } }).text()

    expect(text).toContain('咖啡因 ≤0mg')
  })

  it('API 尚未回傳 allergens／vendors 時不丟例外，過敏原顯示未提供', () => {
    const legacy = createFood()
    delete (legacy as Partial<typeof legacy>).allergens
    const text = mount(FoodMetaInfo, { props: { food: legacy } }).text()

    expect(text).toContain('未提供')
  })
})
