/**
 * 路由權限純函式：合併 matched meta、依登入／角色／模組回傳允許或導向決策（不觸發 UI）。
 * `router/index.ts` 的 `beforeEach` 應與此處行為對齊維護。
 */
import type { SystemModuleCode, UserRole } from '@/core/types'
import type { RouteLocationNormalized, RouteMeta } from 'vue-router'

/** 合併 matched 上每一層的 meta，與 route.meta 對齊，避免守衛讀到不完整的 meta */
export function mergeRouteMetaFromMatched(to: Pick<RouteLocationNormalized, 'matched'>): RouteMeta {
  return to.matched.reduce<RouteMeta>((acc, record) => ({ ...acc, ...record.meta }), {})
}

/**
 * 只看模組權限（requiredModule / requiredModulesAll / requiredModulesAny）是否滿足。
 * 導覽選單用它決定項目可見性，與 evaluateRouteAccess 的模組檢查共用同一份邏輯。
 */
export function hasRequiredModules(
  meta: RouteMeta,
  auth: { hasModule: (code: SystemModuleCode) => boolean; isPwaStandalone?: boolean },
): boolean {
  const requiredModule = meta.requiredModule
  if (requiredModule && !auth.hasModule(requiredModule)) {
    const allowedByPwaLocalOnly = meta.allowPwaLocalOnlyFallback && auth.isPwaStandalone
    if (!allowedByPwaLocalOnly) return false
  }

  const requiredModulesAll = meta.requiredModulesAll
  if (requiredModulesAll && requiredModulesAll.length > 0) {
    if (!requiredModulesAll.every((moduleCode) => auth.hasModule(moduleCode))) return false
  }

  const requiredModulesAny = meta.requiredModulesAny
  if (requiredModulesAny && requiredModulesAny.length > 0) {
    if (!requiredModulesAny.some((moduleCode) => auth.hasModule(moduleCode))) return false
  }

  return true
}

/** 路由守衛純函式結果（不含 UI），供 beforeEach 對應 ElMessage / next */
export type RouteAccessDecision =
  | { kind: 'allow' }
  | {
      kind: 'redirect'
      path: string
      /** 對應 beforeEach 內要顯示的提示種類；none 表示不額外提示 */
      notify: 'none' | 'login' | 'role' | 'module'
    }

/**
 * 依 RouteMeta 與登入狀態決定是否導向；不觸發任何 UI。
 * 行為須與 router/index.ts beforeEach 對照維護。
 */
export function evaluateRouteAccess(
  meta: RouteMeta,
  auth: {
    isLoggedIn: boolean
    userRole: string | undefined
    userGender?: string | null
    hasModule: (code: SystemModuleCode) => boolean
    /** 裝置是否以已安裝 PWA（standalone display-mode）執行；一般瀏覽器分頁一律 false */
    isPwaStandalone?: boolean
    /** 這台裝置是否已完成逐模組同步偏好精靈（見 features/onboarding） */
    hasCompletedSyncPreferenceOnboarding?: boolean
  },
): RouteAccessDecision {
  if (meta.requiresAuth && !auth.isLoggedIn) {
    return { kind: 'redirect', path: '/login', notify: 'login' }
  }

  if (meta.requiresGuest && auth.isLoggedIn) {
    return { kind: 'redirect', path: '/', notify: 'none' }
  }

  if (auth.isLoggedIn && !meta.skipGenderGate && !auth.userGender?.trim()) {
    return { kind: 'redirect', path: '/welcome-profile/intro', notify: 'none' }
  }

  if (
    auth.isLoggedIn &&
    !meta.skipSyncPreferenceGate &&
    auth.userGender?.trim() && // 性別已設定代表基本資料精靈已完成，避免跟性別守衛互搶導向
    auth.isPwaStandalone &&
    !auth.hasCompletedSyncPreferenceOnboarding
  ) {
    return { kind: 'redirect', path: '/welcome-profile/sync-preference', notify: 'none' }
  }

  const allowedRoles = meta.allowedRoles
  if (allowedRoles && allowedRoles.length > 0) {
    if (!auth.userRole || !allowedRoles.some((role: UserRole) => role === auth.userRole)) {
      return { kind: 'redirect', path: '/', notify: 'role' }
    }
  }

  if (!hasRequiredModules(meta, auth)) {
    return { kind: 'redirect', path: '/', notify: 'module' }
  }

  return { kind: 'allow' }
}
