import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createSelectedStore, createShippingAddress, createShippingMethod } from '../test/fixtures'
import ShopShippingAddressPicker from './ShopShippingAddressPicker.vue'

describe('ShopShippingAddressPicker', (): void => {
  it('顯示地址與預設、切換地址與各動作只 emit', async (): Promise<void> => {
    const address = createShippingAddress({ is_default: false })
    const wrapper = mount(ShopShippingAddressPicker, {
      props: {
        method: createShippingMethod(),
        addresses: [address],
        modelValue: null,
        disabled: false,
        loading: false,
      },
    })
    expect(wrapper.text()).toContain('台北市中正區測試路 1 號')
    await wrapper.get('input').setValue()
    expect(wrapper.emitted('update:modelValue')).toEqual([[2]])
    for (const [label, event] of [
      ['編輯', 'edit'],
      ['刪除', 'remove'],
      ['設為預設', 'setDefault'],
      ['新增地址', 'create'],
    ]) {
      await wrapper
        .findAll('button')
        .find((button) => button.text() === label)!
        .trigger('click')
      expect(wrapper.emitted(event!)).toHaveLength(1)
    }
  })
  it('超商顯示品牌與門市；OK 不提供選店按鈕', async (): Promise<void> => {
    const method = createShippingMethod({ kind: 'store_pickup', store_brand: 'seven_eleven' })
    const wrapper = mount(ShopShippingAddressPicker, {
      props: {
        method,
        addresses: [createShippingAddress({ kind: 'store_pickup', ...createSelectedStore() })],
        modelValue: 2,
        disabled: false,
        loading: false,
      },
    })
    expect(wrapper.text()).toContain('7-ELEVEN 台北門市')
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '選擇門市')!
      .trigger('click')
    expect(wrapper.emitted('pickStore')).toEqual([[]])
    await wrapper.setProps({ method: { ...method, store_brand: 'ok_mart' } })
    expect(wrapper.text()).toContain('無法透過地圖選擇門市')
    expect(wrapper.findAll('button').some((button) => button.text() === '選擇門市')).toBe(false)
  })
})
