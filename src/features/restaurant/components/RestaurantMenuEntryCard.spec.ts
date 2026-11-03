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
    props: { entry, quantity: 0, maxQuantity: 10, blockReason: null, disabled: false },
    global: {
      stubs: {
        ElImage: {
          props: ['src', 'alt'],
          template:
            '<div><img :src="src" :alt="alt" /><slot name="error" /><slot name="placeholder" /></div>',
        },
        ElButton: {
          props: ['disabled'],
          emits: ['click'],
          template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
        },
        ElInputNumber: {
          props: ['modelValue', 'min', 'max', 'disabled'],
          emits: ['change'],
          template:
            '<button :disabled="disabled" @click="$emit(\'change\', modelValue - 1)">{{ modelValue }}</button>',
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
    expect(wrapper.text()).toContain('加入')
    expect(wrapper.text()).not.toContain('已停用')
  })
  it('加入、減少和停止增加的狀態由 props 與 change 事件控制（M2、M8、M10）', async () => {
    const wrapper = mountCard(customerEntry)
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('update:quantity')).toEqual([[1]])
    await wrapper.setProps({ quantity: 2, maxQuantity: 2, blockReason: '已停止供應' })
    expect(wrapper.text()).toContain('已選 2 份')
    expect(wrapper.text()).toContain('已停止供應')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('update:quantity')).toEqual([[1], [1]])
    const previousInput = wrapper.get('button').element
    await wrapper.setProps({ resetKey: 1 })
    expect(wrapper.get('button').element).not.toBe(previousInput)
    await wrapper.setProps({ disabled: true })
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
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
  it('狀態列已說明的停用原因不在下方重複；已選份數時仍寫可用量已選完（M6、M10）', async () => {
    const count = (text: string, word: string): number => text.split(word).length - 1
    const stopped = mountCard(customerEntryStopped)
    await stopped.setProps({ blockReason: '已停止供應' })
    expect(count(stopped.text(), '已停止供應')).toBe(1)
    await stopped.setProps({ quantity: 2, maxQuantity: 2 })
    expect(count(stopped.text(), '已停止供應')).toBe(1)

    const soldOut = mountCard(customerEntrySoldOut)
    await soldOut.setProps({ blockReason: '可用量已全部選完' })
    expect(soldOut.text()).toContain('已售完')
    expect(soldOut.text()).not.toContain('可用量已全部選完')
    await soldOut.setProps({ quantity: 3, maxQuantity: 3 })
    expect(soldOut.text()).toContain('可用量已全部選完')

    const open = mountCard(customerEntry)
    await open.setProps({ blockReason: '已達所有購物車合計 10 份上限' })
    expect(open.text()).toContain('已達所有購物車合計 10 份上限')
  })
})
