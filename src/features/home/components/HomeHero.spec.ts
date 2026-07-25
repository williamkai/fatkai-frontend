import { mount, RouterLinkStub } from '@vue/test-utils'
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
  }
})

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mocks.authStore,
}))

function mountHero() {
  return mount(HomeHero, {
    global: { stubs: { RouterLink: RouterLinkStub } },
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
    expect(targets).toContainEqual({ name: 'Guide' })
    expect(wrapper.get('a[href="#join-steps"]').text()).toContain('新手三步驟')
  })

  it('會員只看見已開通模組；皆未開通時改顯示模組廣場 CTA', () => {
    mocks.authStore.user = { id: 1, role_name: UserRole.USER }
    const applyWrapper = mountHero()

    expect(applyWrapper.text()).toContain('去模組廣場點菜')
    expect(applyWrapper.text()).not.toContain('進入食物庫')
    applyWrapper.unmount()

    mocks.activeModules.add(SystemModuleCode.FOOD_LIB)
    const enabledWrapper = mountHero()

    expect(enabledWrapper.text()).toContain('進入食物庫')
    expect(enabledWrapper.text()).not.toContain('去模組廣場點菜')
  })
})
