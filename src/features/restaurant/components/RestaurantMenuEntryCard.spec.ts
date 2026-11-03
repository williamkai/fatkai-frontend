import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { resolveApiUrl } from '@/core/utils/url'
import {
  customerEntry,
  customerEntrySoldOut,
  customerEntryStopped,
  customerEntryStoppedAndSoldOut,
  customerEntryWithoutImage,
} from '../test/customerMenuFixtures'
import type { CustomerMenuEntryRead } from '../types'
import RestaurantMenuEntryCard from './RestaurantMenuEntryCard.vue'

function mountCard(entry: CustomerMenuEntryRead): ReturnType<typeof mount> {
  return mount(RestaurantMenuEntryCard, {
    props: { entry },
    global: {
      stubs: {
        ElImage: {
          props: ['src', 'alt'],
          template:
            '<div><img :src="src" :alt="alt" /><slot name="error" /><slot name="placeholder" /></div>',
        },
      },
    },
  })
}

describe('RestaurantMenuEntryCard', () => {
  it('有圖時顯示完整圖片網址、價格、每份營養素及剩餘量（L5）', () => {
    const wrapper = mountCard(customerEntry)
    expect(wrapper.get('img').attributes('src')).toBe(resolveApiUrl(customerEntry.image_url))
    expect(wrapper.get('img').attributes('alt')).toBe('香煎雞腿 的代表圖片')
    expect(wrapper.text()).toContain('香煎雞腿')
    expect(wrapper.text()).toContain('附時蔬')
    expect(wrapper.text()).toContain('$120')
    for (const nutrient of [
      '熱量 450.5 kcal',
      '蛋白質 30.25 g',
      '脂肪 15.50 g',
      '碳水 40.12 g',
      '鈉 500 mg',
      '剩 30 份',
    ])
      expect(wrapper.text()).toContain(nutrient)
    expect(wrapper.text()).not.toContain('加入')
    expect(wrapper.text()).not.toContain('已停用')
  })
  it('無圖片與說明時顯示預留圖，不顯示說明（L5）', () => {
    const wrapper = mountCard(customerEntryWithoutImage)
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('[aria-label="無圖片"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('附時蔬')
  })
  it('停止供應不顯示剩餘量；停供優先於售完（L6）', () => {
    for (const entry of [customerEntryStopped, customerEntryStoppedAndSoldOut]) {
      const text = mountCard(entry).text()
      expect(text).toContain('已停止供應')
      expect(text).not.toContain('已售完')
      expect(text).not.toContain('剩')
    }
    expect(mountCard(customerEntrySoldOut).text()).toContain('已售完')
  })
})
