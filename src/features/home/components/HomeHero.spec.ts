import { mount, RouterLinkStub } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode, UserRole } from '@/core/types'
import HomeHero from './HomeHero.vue'

const mocks = vi.hoisted(() => {
  const activeModules = new Set<SystemModuleCode>()
  return {
    activeModules,
    authStore: {
      hasModule: vi.fn((code: SystemModuleCode): boolean => activeModules.has(code)),
      isAdmin: false,
      user: null as { id: number; role_name: UserRole } | null,
    },
    googleLogin: vi.fn(async () => undefined),
  }
})

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mocks.authStore,
}))

vi.mock('@/features/auth/composables/useAuth', () => ({
  useAuth: () => ({ googleLogin: mocks.googleLogin, isLoading: ref(false) }),
}))

const GuideLinkStub = defineComponent({
  name: 'GuideLink',
  props: { type: { type: String, required: true }, fallback: { type: Object, default: null } },
  template: '<a><slot /></a>',
})

function mountHero() {
  return mount(HomeHero, {
    global: { stubs: { RouterLink: RouterLinkStub, GuideLink: GuideLinkStub } },
  })
}

describe('HomeHero', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.activeModules.clear()
    mocks.authStore.user = null
    mocks.authStore.isAdmin = false
  })

  it('訪客看見註冊、登入、指南與新手步驟錨點', () => {
    const wrapper = mountHero()
    const targets = wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))

    expect(targets).toContain('/register')
    expect(targets).toContain('/login')
    const guideLink = wrapper.findComponent({ name: 'GuideLink' })
    expect(guideLink.props('type')).toBe('OVERVIEW')
    expect(guideLink.props('fallback')).toEqual({ name: 'Guide' })
    expect(wrapper.get('a[href="#features"]').text()).toContain('看看能幫你做什麼')
  })

  it('訪客點擊 Google 登入按鈕會觸發 googleLogin', async () => {
    const wrapper = mountHero()

    await wrapper.get('button').trigger('click')

    expect(mocks.googleLogin).toHaveBeenCalledTimes(1)
  })

  it('會員只看見已開通模組；皆未開通時改顯示模組廣場 CTA', () => {
    mocks.authStore.user = { id: 1, role_name: UserRole.USER }
    const applyWrapper = mountHero()

    expect(applyWrapper.text()).toContain('去模組廣場點菜')
    expect(applyWrapper.text()).not.toContain('進入飲食紀錄')
    applyWrapper.unmount()

    mocks.activeModules.add(SystemModuleCode.FOOD_LIB)
    const enabledWrapper = mountHero()

    expect(enabledWrapper.text()).toContain('進入飲食紀錄')
    expect(enabledWrapper.text()).not.toContain('去模組廣場點菜')
  })
})
