import type { RouteRecordRaw } from 'vue-router'
import { describe, expect, it } from 'vitest'

import adminRoutes from '@/features/admin/routes'
import analyticsRoutes from '@/features/analytics/routes'
import bodyMetricRoutes from '@/features/body-metric/routes'
import chatRoutes from '@/features/chat/routes'
import coachingRoutes, { coachingJoinRoutes } from '@/features/coaching/routes'
import dateInviteRoutes, { dateInviteGuestRoutes } from '@/features/date-invite/routes'
import dietLogRoutes from '@/features/diet-log/routes'
import exerciseLibraryRoutes from '@/features/exercise-library/routes'
import financeRoutes from '@/features/finance/routes'
import foodLibraryRoutes from '@/features/food-library/routes'
import foodRecommendationRoutes from '@/features/food-recommendation/routes'
import homeRoutes from '@/features/home/routes'
import imageTransformRoutes from '@/features/image-transform/routes'
import lifeCalculatorRoutes from '@/features/life-calculator/routes'
import noteRoutes from '@/features/note/routes'
import onboardingRoutes from '@/features/onboarding/routes'
import { restaurantAdminRoutes } from '@/features/restaurant/routes'
import userRoutes from '@/features/user/routes'
import workoutLogRoutes from '@/features/workout-log/routes'
import { SystemModuleCode } from '@/core/types'

const featureRoutes: Record<string, RouteRecordRaw[]> = {
  admin: adminRoutes,
  analytics: analyticsRoutes,
  bodyMetric: bodyMetricRoutes,
  chat: chatRoutes,
  coaching: coachingRoutes,
  coachingJoin: coachingJoinRoutes,
  dateInvite: dateInviteRoutes,
  dateInviteGuest: dateInviteGuestRoutes,
  dietLog: dietLogRoutes,
  exerciseLibrary: exerciseLibraryRoutes,
  finance: financeRoutes,
  foodLibrary: foodLibraryRoutes,
  foodRecommendation: foodRecommendationRoutes,
  home: homeRoutes,
  imageTransform: imageTransformRoutes,
  lifeCalculator: lifeCalculatorRoutes,
  note: noteRoutes,
  onboarding: onboardingRoutes,
  restaurantAdmin: restaurantAdminRoutes,
  user: userRoutes,
  workoutLog: workoutLogRoutes,
}

function flatten(routes: RouteRecordRaw[]): RouteRecordRaw[] {
  return routes.flatMap((route) => [route, ...flatten(route.children ?? [])])
}

const entries = Object.entries(featureRoutes).flatMap(([feature, routes]) =>
  flatten(routes).map((route) => ({ feature, route })),
)

describe('各 feature routes.ts 結構不變式', () => {
  it('訂購餐次註冊於後臺餐廳路由（H1）', () => {
    expect(
      restaurantAdminRoutes.find((route) => route.name === 'admin-restaurant-sessions'),
    ).toMatchObject({ path: 'restaurant/sessions', meta: { title: '訂購餐次' } })
  })
  it('餐次菜色註冊為獨立後臺頁面（J1）', () => {
    expect(
      restaurantAdminRoutes.find((route) => route.name === 'admin-restaurant-session-items'),
    ).toMatchObject({
      path: 'restaurant/sessions/:id',
      meta: { title: '餐次菜色' },
      beforeEnter: expect.any(Function),
    })
  })
  it('餐廳設定註冊為獨立後臺頁面（K1）', () => {
    expect(
      restaurantAdminRoutes.find((route) => route.name === 'admin-restaurant-settings'),
    ).toMatchObject({ path: 'restaurant/settings', meta: { title: '餐廳設定' } })
  })
  it('路由名稱全域唯一，避免 router.push({ name }) 導到錯的頁面', () => {
    const names = entries.map(({ route }) => route.name).filter((name) => name !== undefined)
    expect(names.length).toBeGreaterThan(0)
    expect(new Set(names).size).toBe(names.length)
  })

  it.each(entries.map(({ feature, route }) => [feature, String(route.name ?? route.path), route]))(
    '%s／%s：頁面元件一律延遲載入（避免把整個 feature 打進首頁 bundle）',
    (_feature, _name, route) => {
      const record = route as RouteRecordRaw
      // 版面外殼（有 children）可以直接 import；只檢查實際頁面
      if (record.redirect !== undefined || record.component === undefined || record.children) return
      expect(typeof record.component).toBe('function')
    },
  )

  it('設定了模組或角色限制的路由必須同時要求登入，否則守衛的限制形同虛設', () => {
    for (const { feature, route } of entries) {
      const meta = route.meta ?? {}
      const restricted =
        meta.requiredModule !== undefined ||
        meta.requiredModulesAny !== undefined ||
        meta.requiredModulesAll !== undefined ||
        meta.allowedRoles !== undefined
      if (restricted) {
        expect(meta.requiresAuth, `${feature}／${String(route.name ?? route.path)}`).toBe(true)
      }
    }
  })

  it('財務管理路由要求 FINANCE 模組，並只在 PWA 裝置放行 Local-Only 模式', () => {
    const finance = financeRoutes.find((route) => route.name === 'Finance')
    expect(finance?.meta).toMatchObject({
      requiresAuth: true,
      requiredModule: SystemModuleCode.FINANCE,
      allowPwaLocalOnlyFallback: true,
    })
  })

  it('只有 Finance 使用 allowPwaLocalOnlyFallback（避免其他模組意外開放離線 Local-Only 後門）', () => {
    const users = entries
      .filter(({ route }) => route.meta?.allowPwaLocalOnlyFallback === true)
      .map(({ route }) => route.name)
    expect(users).toEqual(['Finance'])
  })
})
