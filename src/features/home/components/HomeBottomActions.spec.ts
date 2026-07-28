import { mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import HomeBottomActions from './HomeBottomActions.vue'

const mocks = vi.hoisted(() => {
  const activeModules = new Set<SystemModuleCode>()
  return {
    activeModules,
    authStore: {
      hasModule: vi.fn((code: SystemModuleCode): boolean => activeModules.has(code)),
      isAdmin: false,
      user: null as { id: number } | null,
    },
  }
})

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mocks.authStore,
}))

function mountActions() {
  return mount(HomeBottomActions, {
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
}

describe('HomeBottomActions', () => {
  beforeEach(() => {
    mocks.activeModules.clear()
    mocks.authStore.user = null
    mocks.authStore.isAdmin = false
  })

  it('訪客顯示註冊、登入與指南入口', () => {
    const wrapper = mountActions()

    expect(wrapper.text()).toContain('系統入口')
    expect(wrapper.text()).toContain('申請帳號')
    expect(wrapper.text()).toContain('不急，我先去看看使用指南再說')
  })

  it('已有任一資料庫模組的會員顯示繼續探索提示，無模組或 Admin 不重複顯示', () => {
    mocks.authStore.user = { id: 2 }
    const noModuleWrapper = mountActions()
    expect(noModuleWrapper.find('section').exists()).toBe(false)
    noModuleWrapper.unmount()

    mocks.activeModules.add(SystemModuleCode.EXERCISE_LIB)
    const enabledWrapper = mountActions()
    expect(enabledWrapper.text()).toContain('還想開通其他功能')
    expect(enabledWrapper.get('svg').attributes('aria-hidden')).toBe('true')
    enabledWrapper.unmount()

    mocks.authStore.isAdmin = true
    expect(mountActions().find('section').exists()).toBe(false)
  })
})
