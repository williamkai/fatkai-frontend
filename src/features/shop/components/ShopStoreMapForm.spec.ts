import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createStoreMapSession } from '../test/fixtures'
import ShopStoreMapForm from './ShopStoreMapForm.vue'

afterEach((): void => {
  vi.restoreAllMocks()
})
describe('ShopStoreMapForm', (): void => {
  it('以同頁原生 POST 提交每個回傳欄位，不用 AJAX 或 iframe', async (): Promise<void> => {
    const submit = vi
      .spyOn(HTMLFormElement.prototype, 'submit')
      .mockImplementation((): void => undefined)
    const wrapper = mount(ShopStoreMapForm, { props: { session: null } })
    const session = createStoreMapSession()
    await wrapper.setProps({ session })
    await flushPromises()
    expect(submit).toHaveBeenCalledOnce()
    expect(wrapper.get('form').attributes()).toMatchObject({
      method: 'POST',
      action: session.action_url,
      target: '_self',
      hidden: '',
    })
    expect(
      Object.fromEntries(
        wrapper
          .findAll('input')
          .map((input) => [input.attributes('name'), (input.element as HTMLInputElement).value]),
      ),
    ).toEqual(session.fields)
  })
  it('提交失敗回傳中文提示，可再次提供 session 重試', async (): Promise<void> => {
    vi.spyOn(console, 'error').mockImplementation((): void => undefined)
    const submit = vi
      .spyOn(HTMLFormElement.prototype, 'submit')
      .mockImplementationOnce((): never => {
        throw new Error('blocked')
      })
      .mockImplementation((): void => undefined)
    const wrapper = mount(ShopStoreMapForm, { props: { session: null } })
    await wrapper.setProps({ session: createStoreMapSession() })
    await flushPromises()
    expect(wrapper.emitted('error')?.[0]?.[0]).toContain('重新選擇門市')
    await wrapper.setProps({ session: createStoreMapSession() })
    await flushPromises()
    expect(submit).toHaveBeenCalledTimes(2)
  })
})
