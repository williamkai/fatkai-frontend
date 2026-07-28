import { mount, RouterLinkStub } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import HomeJoinSteps from './HomeJoinSteps.vue'

const mocks = vi.hoisted(() => ({
  authStore: {
    user: null as { id: number } | null,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mocks.authStore,
}))

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('article', slots.default?.())
  },
})

function mountSteps() {
  return mount(HomeJoinSteps, {
    global: {
      stubs: {
        BaseCard: BaseCardStub,
        RouterLink: RouterLinkStub,
      },
    },
  })
}

describe('HomeJoinSteps', () => {
  beforeEach(() => {
    mocks.authStore.user = null
  })

  it('訪客三步驟引導註冊、登入後再申請模組', () => {
    const wrapper = mountSteps()

    expect(wrapper.findAll('article')).toHaveLength(3)
    expect(wrapper.text()).toContain('去註冊')
    expect(wrapper.text()).toContain('我要登入')
    expect(wrapper.text()).toContain('先登入')
  })

  it('會員顯示註冊完成、帳戶設定與模組廣場入口', () => {
    mocks.authStore.user = { id: 3 }
    const wrapper = mountSteps()

    expect(wrapper.text()).toContain('已完成註冊')
    expect(wrapper.text()).toContain('查看帳戶設定')
    expect(wrapper.text()).toContain('前往模組廣場')
    expect(wrapper.get('svg[aria-hidden="true"]').attributes('aria-hidden')).toBe('true')
  })
})
