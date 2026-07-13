import type { SystemModuleCode } from '@/core/types'

export type GuideModuleCtaKind = 'enter' | 'apply' | 'login' | 'planned'

export interface GuideModuleCta {
  kind: GuideModuleCtaKind
  label: string
  href: string
}

const PROFILE_MODULES_HREF = '/user/profile?tab=modules'

export interface UseSiteGuideModuleCtaReturn {
  getModuleCta: (moduleCode: SystemModuleCode, routePath: string | null) => GuideModuleCta
  profileModulesHref: string
}

/**
 * 指南頁：依登入與模組權限決定 CTA 文案與連結
 */
export function useSiteGuideModuleCta(): UseSiteGuideModuleCtaReturn {
  const authStore = useAuthStore()

  function getModuleCta(moduleCode: SystemModuleCode, routePath: string | null): GuideModuleCta {
    if (!routePath) {
      return { kind: 'planned', label: '規劃中', href: '' }
    }
    if (!authStore.user) {
      return {
        kind: 'login',
        label: '登入後至模組廣場申請',
        href: '/login',
      }
    }
    if (authStore.isAdmin || authStore.hasModule(moduleCode)) {
      return { kind: 'enter', label: '進入功能', href: routePath }
    }
    return {
      kind: 'apply',
      label: '前往模組廣場申請',
      href: PROFILE_MODULES_HREF,
    }
  }

  return { getModuleCta, profileModulesHref: PROFILE_MODULES_HREF }
}
