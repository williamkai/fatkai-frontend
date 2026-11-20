import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createShippingMethod } from '../test/fixtures'
import ShopShippingMethodPicker from './ShopShippingMethodPicker.vue'

describe('ShopShippingMethodPicker', (): void => {
  it('顯示整數運費、零元免運門檻，選擇只 emit ID', async (): Promise<void> => {
    const wrapper = mount(ShopShippingMethodPicker, {
      props: {
        methods: [
          createShippingMethod({ free_shipping_threshold: 0 }),
          createShippingMethod({ id: 3, name: '超商取貨', free_shipping_threshold: null }),
        ],
        modelValue: null,
        disabled: false,
      },
    })
    expect(wrapper.text()).toContain('滿 NT$ 0 免運')
    expect(wrapper.text()).toContain('NT$ 60')
    expect(
      wrapper.findAll('input').every((input) => !(input.element as HTMLInputElement).checked),
    ).toBe(true)
    await wrapper.findAll('input')[1]!.setValue()
    expect(wrapper.emitted('update:modelValue')).toEqual([[3]])
    await wrapper.setProps({ disabled: true })
    expect(wrapper.get('fieldset').attributes('disabled')).toBeDefined()
  })
})
