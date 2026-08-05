import { createMemoryHistory, createRouter } from 'vue-router'
import type { RouteLocationNormalized } from 'vue-router'
import { describe, expect, it } from 'vitest'

import { SystemModuleCode, UserRole } from '@/core/types'
import onboardingRoutes from '@/features/onboarding/routes'

import {
  evaluateRouteAccess,
  mergeRouteMetaFromMatched,
  type RouteAccessDecision,
} from './navigationGuard'

type RouteAccessMeta = Parameters<typeof evaluateRouteAccess>[0]
type RouteAccessAuth = Parameters<typeof evaluateRouteAccess>[1]

interface TestSession {
  isLoggedIn: boolean
  userRole: string | undefined
  userGender: string | null | undefined
  activeModules: SystemModuleCode[]
  isPwaStandalone: boolean
  hasCompletedSyncPreferenceOnboarding: boolean
}

interface AccessCase {
  name: string
  meta: RouteAccessMeta
  auth?: Partial<TestSession>
  expected: RouteAccessDecision
}

function createAuth(overrides: Partial<TestSession> = {}): RouteAccessAuth {
  const session: TestSession = {
    isLoggedIn: false,
    userRole: undefined,
    userGender: null,
    activeModules: [],
    // 預設不是 PWA：既有測試案例（多半沒有明確設定這兩欄）維持原本「不會被新守衛攔截」的行為
    isPwaStandalone: false,
    hasCompletedSyncPreferenceOnboarding: false,
    ...overrides,
  }

  return {
    isLoggedIn: session.isLoggedIn,
    userRole: session.userRole,
    userGender: session.userGender,
    hasModule: (code: SystemModuleCode): boolean => session.activeModules.includes(code),
    isPwaStandalone: session.isPwaStandalone,
    hasCompletedSyncPreferenceOnboarding: session.hasCompletedSyncPreferenceOnboarding,
  }
}

const accessCases: AccessCase[] = [
  {
    name: '未登入使用者可進入 public route',
    meta: {},
    expected: { kind: 'allow' },
  },
  {
    name: '未登入使用者進入 authenticated route 時導向登入頁',
    meta: { requiresAuth: true },
    expected: { kind: 'redirect', path: '/login', notify: 'login' },
  },
  {
    name: '未登入使用者可進入 guest route',
    meta: { requiresGuest: true },
    expected: { kind: 'allow' },
  },
  {
    name: '已登入使用者進入 guest route 時先導回首頁且不提示',
    meta: { requiresGuest: true },
    auth: { isLoggedIn: true, userGender: null },
    expected: { kind: 'redirect', path: '/', notify: 'none' },
  },
  {
    name: '已登入且基本資料完整時可進入 authenticated route',
    meta: { requiresAuth: true },
    auth: { isLoggedIn: true, userGender: 'male' },
    expected: { kind: 'allow' },
  },
  {
    name: '已登入但性別為空白時套用 gender gate',
    meta: {},
    auth: { isLoggedIn: true, userGender: '   ' },
    expected: { kind: 'redirect', path: '/welcome-profile/intro', notify: 'none' },
  },
  {
    name: 'skipGenderGate 允許缺少性別的已登入使用者通過',
    meta: { requiresAuth: true, skipGenderGate: true },
    auth: { isLoggedIn: true, userGender: null },
    expected: { kind: 'allow' },
  },
  {
    name: 'PWA 且尚未完成同步偏好精靈時導向精靈頁面',
    meta: {},
    auth: { isLoggedIn: true, userGender: 'female', isPwaStandalone: true },
    expected: { kind: 'redirect', path: '/welcome-profile/sync-preference', notify: 'none' },
  },
  {
    name: '一般瀏覽器分頁（非 PWA）即使沒完成精靈也不導向',
    meta: {},
    auth: {
      isLoggedIn: true,
      userGender: 'female',
      isPwaStandalone: false,
      hasCompletedSyncPreferenceOnboarding: false,
    },
    expected: { kind: 'allow' },
  },
  {
    name: 'PWA 但已完成同步偏好精靈時不導向',
    meta: {},
    auth: {
      isLoggedIn: true,
      userGender: 'female',
      isPwaStandalone: true,
      hasCompletedSyncPreferenceOnboarding: true,
    },
    expected: { kind: 'allow' },
  },
  {
    name: 'skipSyncPreferenceGate 讓精靈頁面自己不會被自己的守衛攔截',
    meta: { skipSyncPreferenceGate: true },
    auth: { isLoggedIn: true, userGender: 'female', isPwaStandalone: true },
    expected: { kind: 'allow' },
  },
  {
    name: 'PWA 但性別尚未設定時優先套用性別守衛，不會跟同步偏好守衛搶導向',
    meta: {},
    auth: { isLoggedIn: true, userGender: null, isPwaStandalone: true },
    expected: { kind: 'redirect', path: '/welcome-profile/intro', notify: 'none' },
  },
  {
    name: 'Role 在 allowlist 內時允許通過',
    meta: { allowedRoles: [UserRole.ADMIN] },
    auth: { isLoggedIn: true, userGender: 'female', userRole: UserRole.ADMIN },
    expected: { kind: 'allow' },
  },
  {
    name: 'Role 不在 allowlist 內時導回首頁並提示權限不足',
    meta: { allowedRoles: [UserRole.ADMIN] },
    auth: { isLoggedIn: true, userGender: 'female', userRole: UserRole.USER },
    expected: { kind: 'redirect', path: '/', notify: 'role' },
  },
  {
    name: '缺少 Role 時不可進入有 allowlist 的路由',
    meta: { allowedRoles: [UserRole.ADMIN] },
    auth: { isLoggedIn: true, userGender: 'female' },
    expected: { kind: 'redirect', path: '/', notify: 'role' },
  },
  {
    name: '空 Role allowlist 不限制進入',
    meta: { allowedRoles: [] },
    auth: { isLoggedIn: true, userGender: 'female' },
    expected: { kind: 'allow' },
  },
  {
    name: '擁有 requiredModule 時允許通過',
    meta: { requiredModule: SystemModuleCode.FOOD_LIB },
    auth: {
      isLoggedIn: true,
      userGender: 'female',
      activeModules: [SystemModuleCode.FOOD_LIB],
    },
    expected: { kind: 'allow' },
  },
  {
    name: '缺少 requiredModule 時導回首頁並提示 Module 權限不足',
    meta: { requiredModule: SystemModuleCode.FOOD_LIB },
    auth: { isLoggedIn: true, userGender: 'female' },
    expected: { kind: 'redirect', path: '/', notify: 'module' },
  },
  {
    name: 'allowPwaLocalOnlyFallback：缺少 requiredModule 但是 PWA standalone 時放行走 Local-Only',
    meta: { requiredModule: SystemModuleCode.FINANCE, allowPwaLocalOnlyFallback: true },
    auth: {
      isLoggedIn: true,
      userGender: 'female',
      isPwaStandalone: true,
      hasCompletedSyncPreferenceOnboarding: true,
    },
    expected: { kind: 'allow' },
  },
  {
    name: 'allowPwaLocalOnlyFallback：缺少 requiredModule 且不是 PWA standalone 時仍導回首頁',
    meta: { requiredModule: SystemModuleCode.FINANCE, allowPwaLocalOnlyFallback: true },
    auth: { isLoggedIn: true, userGender: 'female', isPwaStandalone: false },
    expected: { kind: 'redirect', path: '/', notify: 'module' },
  },
  {
    name: 'allowPwaLocalOnlyFallback：即使是 PWA standalone，有 requiredModule 權限一樣正常通過',
    meta: { requiredModule: SystemModuleCode.FINANCE, allowPwaLocalOnlyFallback: true },
    auth: {
      isLoggedIn: true,
      userGender: 'female',
      isPwaStandalone: true,
      hasCompletedSyncPreferenceOnboarding: true,
      activeModules: [SystemModuleCode.FINANCE],
    },
    expected: { kind: 'allow' },
  },
  {
    name: '擁有 requiredModulesAll 的全部 Module 時允許通過',
    meta: {
      requiredModulesAll: [
        SystemModuleCode.DIET_LOG,
        SystemModuleCode.BODY_METRIC,
        SystemModuleCode.FOOD_LIB,
      ],
    },
    auth: {
      isLoggedIn: true,
      userGender: 'female',
      activeModules: [
        SystemModuleCode.DIET_LOG,
        SystemModuleCode.BODY_METRIC,
        SystemModuleCode.FOOD_LIB,
      ],
    },
    expected: { kind: 'allow' },
  },
  {
    name: 'requiredModulesAll 缺少任一 Module 時拒絕進入',
    meta: {
      requiredModulesAll: [
        SystemModuleCode.DIET_LOG,
        SystemModuleCode.BODY_METRIC,
        SystemModuleCode.FOOD_LIB,
      ],
    },
    auth: {
      isLoggedIn: true,
      userGender: 'female',
      activeModules: [SystemModuleCode.DIET_LOG, SystemModuleCode.BODY_METRIC],
    },
    expected: { kind: 'redirect', path: '/', notify: 'module' },
  },
  {
    name: 'requiredModulesAny 擁有任一 Module 時允許通過',
    meta: {
      requiredModulesAny: [SystemModuleCode.DIET_LOG, SystemModuleCode.WORKOUT_LOG],
    },
    auth: {
      isLoggedIn: true,
      userGender: 'female',
      activeModules: [SystemModuleCode.WORKOUT_LOG],
    },
    expected: { kind: 'allow' },
  },
  {
    name: 'requiredModulesAny 全部缺少時拒絕進入',
    meta: {
      requiredModulesAny: [SystemModuleCode.DIET_LOG, SystemModuleCode.WORKOUT_LOG],
    },
    auth: { isLoggedIn: true, userGender: 'female' },
    expected: { kind: 'redirect', path: '/', notify: 'module' },
  },
  {
    name: '空 Module 條件陣列不限制進入',
    meta: { requiredModulesAll: [], requiredModulesAny: [] },
    auth: { isLoggedIn: true, userGender: 'female' },
    expected: { kind: 'allow' },
  },
  {
    name: 'Role 與 Module 同時不符時優先回報 Role',
    meta: {
      allowedRoles: [UserRole.ADMIN],
      requiredModule: SystemModuleCode.FINANCE,
    },
    auth: { isLoggedIn: true, userGender: 'female', userRole: UserRole.USER },
    expected: { kind: 'redirect', path: '/', notify: 'role' },
  },
]

describe('evaluateRouteAccess', () => {
  it.each(accessCases)('$name', ({ meta, auth, expected }) => {
    expect(evaluateRouteAccess(meta, createAuth(auth))).toEqual(expected)
  })
})

describe('mergeRouteMetaFromMatched', () => {
  it('保留父層 requiresAuth 並合併子層 skipGenderGate', () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: onboardingRoutes,
    })
    const resolvedRoute = router.resolve('/welcome-profile/intro')
    if (resolvedRoute.name === null) {
      throw new Error('Onboarding intro route should have a name')
    }
    const route: RouteLocationNormalized = {
      ...resolvedRoute,
      name: resolvedRoute.name,
    }
    const meta = mergeRouteMetaFromMatched(route)

    expect(meta).toMatchObject({
      requiresAuth: true,
      skipGenderGate: true,
      title: '歡迎使用',
    })
    expect(evaluateRouteAccess(meta, createAuth())).toEqual({
      kind: 'redirect',
      path: '/login',
      notify: 'login',
    })
    expect(
      evaluateRouteAccess(
        meta,
        createAuth({
          isLoggedIn: true,
          userGender: null,
        }),
      ),
    ).toEqual({ kind: 'allow' })
  })
})
