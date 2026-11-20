import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { ElDialog, ElInputNumber } from 'element-plus'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createProductListItem } from '../test/fixtures'
import ShopVariantDialog from './ShopVariantDialog.vue'

enableAutoUnmount(afterEach)

describe('ShopVariantDialog', (): void => {
  it('顯示規格現價，選擇、數量與確認都交回父層', async (): Promise<void> => {
    const wrapper = mount(ShopVariantDialog, {
      props: {
        visible: true,
        product: createProductListItem(),
        selectedVariantId: 10,
        quantity: 1,
      },
      attachTo: document.body,
      global: {
        components: { ElDialog, ElInputNumber },
        renderStubDefaultSlot: true,
        stubs: { teleport: true, transition: false },
      },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('棒球帽')
    expect(wrapper.text()).toContain('NT$ 1,490')
    await wrapper.findAll('input[type="radio"]')[1]!.setValue()
    expect(wrapper.emitted('update:selectedVariantId')).toEqual([[11]])
    const quantity = wrapper.getComponent(ElInputNumber)
    expect(quantity.props()).toMatchObject({ min: 1, max: 99, precision: 0 })
    quantity.vm.$emit('update:modelValue', 3)
    expect(wrapper.emitted('update:quantity')).toEqual([[3]])
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '加入購物車')!
      .trigger('click')
    expect(wrapper.emitted('confirm')).toEqual([[]])
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '取消')!
      .trigger('click')
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
  })

  it('使用 Element Plus 的 Escape 關閉，未選規格不可確認', async (): Promise<void> => {
    const wrapper = mount(ShopVariantDialog, {
      props: {
        visible: true,
        product: createProductListItem(),
        selectedVariantId: null,
        quantity: 1,
      },
      attachTo: document.body,
      global: {
        components: { ElDialog, ElInputNumber },
        renderStubDefaultSlot: true,
        stubs: { teleport: true, transition: false },
      },
    })
    await flushPromises()
    expect(
      wrapper
        .findAll('button')
        .find((button) => button.text() === '加入購物車')!
        .attributes('disabled'),
    ).toBeDefined()
    expect(wrapper.getComponent(ElDialog).props('closeOnPressEscape')).toBe(true)
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }),
    )
    await flushPromises()
    await vi.waitFor((): void => {
      expect(wrapper.emitted('update:visible')).toContainEqual([false])
    })
  })
})
