import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { ElDialog } from 'element-plus'
import { afterEach, describe, expect, it } from 'vitest'
import { createSelectedStore, createShippingAddress } from '../test/fixtures'
import ShopShippingAddressFormDialog from './ShopShippingAddressFormDialog.vue'

enableAutoUnmount(afterEach)
describe('ShopShippingAddressFormDialog', (): void => {
  it('宅配表單限制欄位長度、電話與郵遞區號，emit 不含另一種類資料', async (): Promise<void> => {
    const wrapper = mount(ShopShippingAddressFormDialog, {
      props: {
        modelValue: true,
        kind: 'home_delivery',
        address: createShippingAddress(),
        store: null,
        saving: false,
        notice: '',
      },
      attachTo: document.body,
      global: {
        renderStubDefaultSlot: true,
        components: { ElDialog },
        stubs: { teleport: true, transition: false },
      },
    })
    await flushPromises()
    expect(wrapper.get('input[name="recipient_phone"]').attributes('pattern')).toBe('09[0-9]{8}')
    expect(wrapper.get('input[name="postal_code"]').attributes('maxlength')).toBe('6')
    await wrapper.get('input[name="city"]').setValue('新北市')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('save')?.[0]?.[0]).toMatchObject({
      kind: 'home_delivery',
      city: '新北市',
      store_id: null,
      store_brand: null,
    })
    await wrapper.setProps({ saving: true })
    expect(wrapper.get('fieldset').attributes('disabled')).toBeDefined()
  })
  it('門市唯讀且只詢問姓名與手機，表單錯誤保留輸入', async (): Promise<void> => {
    const store = createSelectedStore()
    const wrapper = mount(ShopShippingAddressFormDialog, {
      props: {
        modelValue: true,
        kind: 'store_pickup',
        address: null,
        store,
        saving: false,
        notice: '',
      },
      attachTo: document.body,
      global: {
        renderStubDefaultSlot: true,
        components: { ElDialog },
        stubs: { teleport: true, transition: false },
      },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('台北門市')
    expect(wrapper.findAll('input')).toHaveLength(2)
    await wrapper.get('input[name="recipient_name"]').setValue('陳小華')
    await wrapper.get('input[name="recipient_phone"]').setValue('0987654321')
    await wrapper.setProps({ notice: '請先刪除一筆再新增' })
    expect((wrapper.get('input[name="recipient_name"]').element as HTMLInputElement).value).toBe(
      '陳小華',
    )
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('save')?.[0]?.[0]).toMatchObject({
      kind: 'store_pickup',
      ...store,
      recipient_name: '陳小華',
      recipient_phone: '0987654321',
      postal_code: null,
      city: null,
      district: null,
      address_line: null,
    })
  })
})
