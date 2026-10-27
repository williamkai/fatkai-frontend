import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { API_BASE_URL } from '@/core/utils/url'
import ImageTransformPicture from './ImageTransformPicture.vue'

function mountPicture(url: string | null): ReturnType<typeof mount> {
  return mount(ImageTransformPicture, {
    props: { url, alt: '轉換結果' },
    global: { stubs: { ElIcon: true, IEpPicture: true } },
  })
}

describe('ImageTransformPicture', () => {
  it('相對路徑補上 API base，保留 alt 與預設 contain；可切換 cover', async () => {
    const wrapper = mountPicture('/v1/files/12')
    expect(wrapper.get('img').attributes()).toMatchObject({
      src: `${API_BASE_URL.replace(/\/$/, '')}/v1/files/12`,
      alt: '轉換結果',
      loading: 'lazy',
    })
    expect(wrapper.get('img').classes()).toContain('object-contain')
    await wrapper.setProps({ fit: 'cover' })
    expect(wrapper.get('img').classes()).toContain('object-cover')
    wrapper.unmount()
  })

  it('載入失敗顯示替代文字，更換 URL 後可再次顯示圖片', async () => {
    const wrapper = mountPicture('https://example.com/old.webp')
    await wrapper.get('img').trigger('error')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain('圖片已移除')
    await wrapper.setProps({ url: 'https://example.com/new.webp' })
    expect(wrapper.get('img').attributes('src')).toBe('https://example.com/new.webp')
    expect(wrapper.text()).not.toContain('圖片已移除')
    wrapper.unmount()
  })

  it('URL 為 null 時直接顯示替代畫面，取得 URL 後恢復', async () => {
    const wrapper = mountPicture(null)
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain('圖片已移除')
    await wrapper.setProps({ url: 'blob:preview' })
    expect(wrapper.get('img').attributes('src')).toBe('blob:preview')
    wrapper.unmount()
  })
})
