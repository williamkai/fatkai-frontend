import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import { useSiteGuideModuleCta } from './useSiteGuide'

const mocks = vi.hoisted(() => ({
  authStore: {
    hasModule: vi.fn<(code: SystemModuleCode) => boolean>(),
    isAdmin: false,
    user: null as { id: number } | null,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mocks.authStore,
}))

describe('useSiteGuideModuleCta', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.authStore.user = null
    mocks.authStore.isAdmin = false
    mocks.authStore.hasModule.mockReturnValue(false)
  })

  it('尚無 route 的模組一律顯示規劃中', () => {
    const { getModuleCta } = useSiteGuideModuleCta()

    expect(getModuleCta(SystemModuleCode.FILES, null)).toEqual({
      kind: 'planned',
      label: '規劃中',
      href: '',
    })
    expect(mocks.authStore.hasModule).not.toHaveBeenCalled()
  })

  it('訪客被引導登入，登入但未開通者被引導到模組廣場', () => {
    const { getModuleCta, profileModulesHref } = useSiteGuideModuleCta()

    expect(getModuleCta(SystemModuleCode.NOTE, '/note')).toEqual({
      kind: 'login',
      label: '登入後至模組廣場申請',
      href: '/login',
    })

    mocks.authStore.user = { id: 9 }
    expect(getModuleCta(SystemModuleCode.NOTE, '/note')).toEqual({
      kind: 'apply',
      label: '前往模組廣場申請',
      href: '/user/profile?tab=modules',
    })
    expect(profileModulesHref).toBe('/user/profile?tab=modules')
  })

  it('Admin 或已開通模組的會員可直接進入功能', () => {
    const { getModuleCta } = useSiteGuideModuleCta()
    mocks.authStore.user = { id: 9 }
    mocks.authStore.hasModule.mockImplementation(
      (code: SystemModuleCode): boolean => code === SystemModuleCode.FOOD_LIB,
    )

    expect(getModuleCta(SystemModuleCode.FOOD_LIB, '/food-library')).toEqual({
      kind: 'enter',
      label: '進入功能',
      href: '/food-library',
    })

    mocks.authStore.isAdmin = true
    expect(getModuleCta(SystemModuleCode.FINANCE, '/finance')).toEqual({
      kind: 'enter',
      label: '進入功能',
      href: '/finance',
    })
  })
})
