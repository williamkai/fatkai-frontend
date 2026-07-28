import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import GuideMediaFigure from './GuideMediaFigure.vue'

describe('GuideMediaFigure', () => {
  it('提供 lazy image 與可關聯、可展開的行動版圖片說明', async () => {
    const wrapper = mount(GuideMediaFigure, {
      props: {
        alt: '飲食紀錄畫面',
        imageSrc: '/images/guide/diet.png',
      },
      slots: {
        caption: '<p>第一步先選日期</p>',
      },
      global: {
        stubs: { ElIcon: true },
      },
    })
    const image = wrapper.get('img')
    const toggle = wrapper.get('button')
    const caption = wrapper.get('.caption-body')
    const captionId = caption.attributes('id')

    expect(image.attributes()).toMatchObject({
      alt: '飲食紀錄畫面',
      decoding: 'async',
      loading: 'lazy',
      src: '/images/guide/diet.png',
    })
    expect(toggle.attributes()).toMatchObject({
      'aria-controls': captionId,
      'aria-expanded': 'false',
      type: 'button',
    })
    expect(caption.classes()).toContain('hidden')

    await toggle.trigger('click')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(caption.classes()).toContain('block')
    expect(wrapper.text()).toContain('第一步先選日期')
  })

  it('沒有 caption slot 時不建立空說明與切換按鈕', () => {
    const wrapper = mount(GuideMediaFigure, {
      props: {
        alt: '純圖片',
        imageSrc: '/image.png',
      },
    })

    expect(wrapper.find('figcaption').exists()).toBe(false)
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
