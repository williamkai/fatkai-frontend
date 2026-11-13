import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPayment } from '../test/fixtures'
import ShopPaymentForm from './ShopPaymentForm.vue'

enableAutoUnmount(afterEach)
afterEach((): void => {
  vi.restoreAllMocks()
})

describe('ShopPaymentForm', (): void => {
  it('同頁 POST 提交全部十二個簽章欄位，保留空白與特殊字元，數字使用表單字串值', async (): Promise<void> => {
    const submit = vi
      .spyOn(HTMLFormElement.prototype, 'submit')
      .mockImplementation((): void => undefined)
    const payment = createPayment()
    const wrapper = mount(ShopPaymentForm, { props: { payment } })
    await flushPromises()
    expect(submit).toHaveBeenCalledOnce()
    expect(wrapper.get('form').attributes()).toMatchObject({
      method: 'POST',
      action: payment.action_url,
      target: '_self',
      hidden: '',
    })
    expect(wrapper.findAll('input')).toHaveLength(12)
    expect(
      Object.fromEntries(new FormData(wrapper.get('form').element as HTMLFormElement)),
    ).toEqual(
      Object.fromEntries(
        Object.entries(payment.fields).map(([key, value]) => [key, String(value)]),
      ),
    )
    await wrapper.setProps({ payment: null })
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('提交失敗回傳提示，新的付款結果可再次提交', async (): Promise<void> => {
    vi.spyOn(console, 'error').mockImplementation((): void => undefined)
    const submit = vi
      .spyOn(HTMLFormElement.prototype, 'submit')
      .mockImplementationOnce((): never => {
        throw new Error('blocked')
      })
      .mockImplementation((): void => undefined)
    const wrapper = mount(ShopPaymentForm, { props: { payment: createPayment() } })
    await flushPromises()
    expect(wrapper.emitted('error')).toEqual([['付款頁面無法開啟，請重新付款。']])
    await wrapper.setProps({ payment: createPayment() })
    await flushPromises()
    expect(submit).toHaveBeenCalledTimes(2)
  })
})
