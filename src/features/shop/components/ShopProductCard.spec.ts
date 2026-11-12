import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { resolveApiUrl } from '@/core/utils/url'
import { createProductListItem } from '../test/fixtures'
import ShopProductCard from './ShopProductCard.vue'

describe('ShopProductCard', (): void => {
  it('商品卡片為詳情連結，包含封面 alt、整數元價格與起價提示', (): void => {
    const product = createProductListItem()
    const wrapper = mount(ShopProductCard, {
      props: { product },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toEqual({
      name: 'ShopProductDetail',
      params: { id: 5 },
    })
    expect(wrapper.get('a').attributes('aria-label')).toBe('查看商品：棒球帽')
    expect(wrapper.get('img').attributes('src')).toBe(resolveApiUrl(product.cover_image_url))
    expect(wrapper.get('img').attributes('alt')).toBe('棒球帽 的封面')
    expect(wrapper.text()).toContain('NT$ 1,390 起')
  })

  it('沒有封面時顯示無圖狀態；單一價格不顯示起', (): void => {
    const wrapper = mount(ShopProductCard, {
      props: {
        product: createProductListItem({ cover_image_url: null, has_multiple_prices: false }),
      },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain('暫無商品圖片')
    expect(wrapper.text()).not.toContain('起')
  })

  it.each(['card', 'list'] as const)(
    '%s 模式顯示分類與規格數，加入按鈕不在連結內',
    async (mode): Promise<void> => {
      const product = createProductListItem({ description: '<b>純文字介紹</b>' })
      const wrapper = mount(ShopProductCard, {
        props: { product, mode },
        global: { stubs: { RouterLink: RouterLinkStub } },
      })
      expect(wrapper.text()).toContain('配件')
      expect(wrapper.text()).toContain('2 種規格')
      expect(wrapper.get('button').element.closest('a')).toBeNull()
      await wrapper.get('button').trigger('click')
      expect(wrapper.emitted('add')).toEqual([[product]])
      expect(wrapper.findAllComponents(RouterLinkStub)).toHaveLength(2)
      if (mode === 'list') {
        expect(wrapper.text()).toContain('<b>純文字介紹</b>')
        expect(wrapper.find('b').exists()).toBe(false)
        expect(wrapper.find('.line-clamp-2').exists()).toBe(true)
      }
      await wrapper.setProps({
        product: createProductListItem({ variants: product.variants.slice(0, 1) }),
      })
      if (mode === 'list') expect(wrapper.text()).toContain('1 種規格')
      else expect(wrapper.text()).not.toContain('1 種規格')
    },
  )
})
