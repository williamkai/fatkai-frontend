import { mount, RouterLinkStub } from '@vue/test-utils'
import { ElInputNumber } from 'element-plus'
import { describe, expect, it } from 'vitest'
import { resolveApiUrl } from '@/core/utils/url'
import type { ShopCartRow } from '../types'
import { createCartVariant } from '../test/fixtures'
import ShopCartItems from './ShopCartItems.vue'

function createRows(): ShopCartRow[] {
  return [
    { variantId: 10, quantity: 2, variant: createCartVariant(), status: 'available' },
    {
      variantId: 11,
      quantity: 1,
      variant: createCartVariant({ id: 11, is_purchasable: false }),
      status: 'unavailable',
    },
    { variantId: 12, quantity: 3, variant: null, status: 'unavailable' },
    { variantId: 13, quantity: 1, variant: null, status: 'pending' },
  ]
}

describe('ShopCartItems', (): void => {
  it('顯示圖片、現價、單列小計與失效列，沒有資料時不捏造名稱或價格', (): void => {
    const wrapper = mount(ShopCartItems, {
      props: { rows: createRows() },
      global: { components: { ElInputNumber }, stubs: { RouterLink: RouterLinkStub } },
    })
    const rows = wrapper.findAll('li')
    expect(rows[0]!.text()).toContain('單價 NT$ 1,390')
    expect(rows[0]!.text()).toContain('小計 NT$ 2,780')
    expect(rows[0]!.get('img').attributes('alt')).toBe('棒球帽 的封面')
    expect(rows[0]!.get('img').attributes('src')).toBe(resolveApiUrl('/v1/files/public/cap.png'))
    expect(rows[1]!.text()).toContain('已下架')
    expect(rows[1]!.text()).toContain('小計 —')
    expect(rows[2]!.text()).toContain('商品已不存在')
    expect(rows[2]!.text()).toContain('已下架')
    expect(rows[2]!.find('a').exists()).toBe(false)
    expect(rows[3]!.text()).toContain('商品資料待更新')
    expect(rows[3]!.text()).not.toContain('已下架')
  })

  it.each([false, true])(
    'compact=%s 數量與手動移除正確傳回 ID，不直接改動 props',
    async (compact: boolean): Promise<void> => {
      const rows = createRows()
      const wrapper = mount(ShopCartItems, {
        props: { rows, compact },
        global: { components: { ElInputNumber }, stubs: { RouterLink: RouterLinkStub } },
      })
      const stepper = wrapper.findAllComponents(ElInputNumber)[1]!
      expect(stepper.props()).toMatchObject({ min: 1, max: 99, precision: 0 })
      stepper.vm.$emit('update:modelValue', 7)
      expect(wrapper.emitted('quantity')).toEqual([[11, 7]])
      stepper.vm.$emit('update:modelValue', undefined)
      expect(wrapper.emitted('quantity')).toEqual([
        [11, 7],
        [11, 1],
      ])
      await wrapper.findAll('li')[2]!.get('button[aria-label^="移除"]').trigger('click')
      expect(wrapper.emitted('remove')).toEqual([[12]])
      expect(rows[1]!.quantity).toBe(1)
      if (compact) expect(wrapper.text()).not.toContain('小計')
    },
  )
})
