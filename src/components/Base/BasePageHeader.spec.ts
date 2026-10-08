import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { describe, expect, it } from 'vitest'
import BasePageHeader from './BasePageHeader.vue'

describe('BasePageHeader', () => {
  it('圖片圖示使用標題 alt，action 是原生 button 並 emit', async () => {
    const wrapper = mount(BasePageHeader, {
      props: {
        title: '財務管理',
        subtitle: '摘要',
        icon: '/finance.png',
        btnLabel: '新增帳戶',
        theme: 'green',
      },
      global: {
        stubs: {
          ElIcon: defineComponent({ template: '<span><slot /></span>' }),
          IEpPlus: true,
        },
      },
    })

    expect(wrapper.get('img').attributes('alt')).toBe('財務管理圖示')
    const action = wrapper.get('button')
    expect(action.attributes('type')).toBe('button')
    await action.trigger('click')
    expect(wrapper.emitted('action')).toHaveLength(1)
  })

  it('emoji 與自訂 slots 正確渲染，center layout 套用置中 class', () => {
    const wrapper = mount(BasePageHeader, {
      props: {
        title: '健康',
        icon: '💪',
        layout: 'center',
      },
      slots: {
        default: '<a href="/custom">自訂操作</a>',
      },
    })

    expect(wrapper.text()).toContain('💪')
    expect(wrapper.text()).toContain('自訂操作')
    expect(wrapper.get('.flex').classes()).toContain('text-center')
  })

  it.each([
    '✉️',
    '👩🏽‍💻',
    '👨‍👩‍👧‍👦',
    '🇹🇼',
    '1️⃣',
    '🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}',
  ])('置中標題保留完整 emoji %s，文字漸層不套用到 emoji', (emoji: string): void => {
    const title = `給你的一份小邀請 ${emoji}`
    const wrapper = mount(BasePageHeader, {
      props: { title, layout: 'center' },
      global: { stubs: { ElIcon: true, IEpPlus: true } },
    })
    const heading = wrapper.get('h1')

    expect(heading.text()).toBe(title)
    expect(heading.classes()).not.toContain('bg-clip-text')
    const emojiSpan = heading.findAll('span').find((span) => span.text() === emoji)
    expect(emojiSpan).toBeDefined()
    expect(emojiSpan?.classes()).not.toContain('text-transparent')
    expect(heading.get('.bg-clip-text').text()).toBe('給你的一份小邀請')
  })

  it('大寫副檔名的圖片網址仍正確辨識為圖片（回歸：曾經因缺少 i flag 被誤判為文字）', () => {
    const wrapper = mount(BasePageHeader, {
      props: {
        title: '財務管理',
        icon: '/finance.PNG',
      },
    })

    expect(wrapper.find('img').exists()).toBe(true)
    expect(wrapper.find('img').attributes('src')).toBe('/finance.PNG')
  })
})
