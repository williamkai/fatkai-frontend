import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { DateInviteCuteStep } from '../types'
import CuteStepCard from './CuteStepCard.vue'

describe('CuteStepCard', () => {
  it('stepIndex 為 null（挽留分支）時不顯示進度點', () => {
    const step: DateInviteCuteStep = { step: -1, action: 'message', text: '不要走' }
    const wrapper = mount(CuteStepCard, { props: { step, stepIndex: null, totalSteps: 3 } })

    expect(wrapper.text()).toContain('不要走')
    expect(wrapper.findAll('span')).toHaveLength(0)
  })

  it('stepIndex 有值時依 totalSteps 顯示對應數量的進度點，且目前位置加寬', () => {
    const step: DateInviteCuteStep = { step: 1, action: 'message' }
    const wrapper = mount(CuteStepCard, { props: { step, stepIndex: 1, totalSteps: 3 } })

    const dots = wrapper.findAll('span')
    expect(dots).toHaveLength(3)
    expect(dots[0]?.classes()).toContain('bg-pink-400')
    expect(dots[1]?.classes()).toEqual(expect.arrayContaining(['bg-pink-400', 'w-6']))
    expect(dots[2]?.classes()).toContain('bg-gray-200')
  })

  it('沒有 image_url／text 時不顯示圖片與文字，但仍渲染 slot', () => {
    const step: DateInviteCuteStep = { step: 0, action: 'select_location' }
    const wrapper = mount(CuteStepCard, {
      props: { step, stepIndex: 0, totalSteps: 1 },
      slots: { default: '<button>下一步</button>' },
    })

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('p').exists()).toBe(false)
    expect(wrapper.text()).toContain('下一步')
  })

  it('有 image_url／text 時顯示圖片與文字', () => {
    const step: DateInviteCuteStep = {
      step: 0,
      action: 'message',
      text: '哈囉',
      image_url: 'https://example.com/img.jpg',
    }
    const wrapper = mount(CuteStepCard, { props: { step, stepIndex: 0, totalSteps: 1 } })

    expect(wrapper.get('img').attributes('src')).toBe('https://example.com/img.jpg')
    expect(wrapper.text()).toContain('哈囉')
  })
})
