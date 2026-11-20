import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { resolveApiUrl } from '@/core/utils/url'
import { createProduct } from '../test/fixtures'
import ShopProductGallery from './ShopProductGallery.vue'

describe('ShopProductGallery', (): void => {
  it('第一張為封面，點縮圖切換主圖與可存取的選取狀態', async (): Promise<void> => {
    const { images, name } = createProduct()
    const wrapper = mount(ShopProductGallery, { props: { images, productName: name } })
    expect(wrapper.get('img').attributes('src')).toBe(resolveApiUrl(images[0]!.url))
    expect(wrapper.get('img').attributes('alt')).toBe('棒球帽 的商品圖片 1')
    const buttons = wrapper.findAll('button')
    expect(buttons[0]!.attributes('aria-pressed')).toBe('true')
    await buttons[1]!.trigger('click')
    expect(wrapper.get('img').attributes('src')).toBe('https://example.com/second.png')
    expect(wrapper.get('img').attributes('alt')).toBe('棒球帽 的商品圖片 2')
    expect(buttons[1]!.attributes('aria-pressed')).toBe('true')
    expect(buttons[0]!.attributes('aria-pressed')).toBe('false')
    await wrapper.setProps({ images: [images[0]!] })
    expect(wrapper.get('img').attributes('src')).toBe(resolveApiUrl(images[0]!.url))
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('沒有圖片時顯示無圖狀態', (): void => {
    const wrapper = mount(ShopProductGallery, { props: { images: [], productName: '棒球帽' } })
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain('暫無商品圖片')
  })
})
