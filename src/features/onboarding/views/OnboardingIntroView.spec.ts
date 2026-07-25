import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import OnboardingIntroView from './OnboardingIntroView.vue'

const mocks = vi.hoisted(() => ({
  push: vi.fn(() => Promise.resolve()),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('article', slots.default?.())
  },
})

describe('OnboardingIntroView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('說明三類功能，開始設定按鈕導向 Profile wizard', async () => {
    const wrapper = mount(OnboardingIntroView, {
      global: { stubs: { BaseCard: BaseCardStub } },
    })

    expect(wrapper.get('h1').text()).toContain('歡迎使用 Kai Studio')
    expect(wrapper.text()).toContain('飲食')
    expect(wrapper.text()).toContain('健身')
    expect(wrapper.text()).toContain('體態')

    const button = wrapper.get('button')
    expect(button.attributes('type')).toBe('button')
    await button.trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({ name: 'OnboardingProfile' })
  })
})
