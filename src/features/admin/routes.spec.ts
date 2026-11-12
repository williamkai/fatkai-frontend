import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { UserRole } from '@/core/types'

const mocks = vi.hoisted(() => ({ shopEnabled: true }))
vi.mock('@/config/featureFlags', () => ({ isShopEnabled: () => mocks.shopEnabled }))

describe('Admin Shop 路由', (): void => {
  beforeEach((): void => {
    vi.resetModules()
  })

  it('開啟 Shop 時註冊訂單管理並承接後台登入與角色保護', async (): Promise<void> => {
    mocks.shopEnabled = true
    const { default: routes } = await import('./routes')
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/admin',
          meta: { requiresAuth: true, allowedRoles: [UserRole.ADMIN] },
          children: routes,
        },
      ],
    })
    const match = router.resolve('/admin/shop-orders')
    expect(match.name).toBe('admin-shop-orders')
    expect(match.meta).toMatchObject({
      title: '訂單管理',
      requiresAuth: true,
      allowedRoles: [UserRole.ADMIN],
    })
    const index = routes.findIndex((route) => route.name === 'admin-shop')
    expect(routes[index + 1]?.name).toBe('admin-shop-orders')
    expect(typeof routes[index + 1]?.component).toBe('function')
  })

  it('關閉 Shop 時商品與訂單路由均不註冊，其他後台路由保留', async (): Promise<void> => {
    mocks.shopEnabled = false
    const { default: routes } = await import('./routes')
    expect(routes.some((route) => route.name === 'admin-shop')).toBe(false)
    expect(routes.some((route) => route.name === 'admin-shop-orders')).toBe(false)
    expect(routes.some((route) => route.name === 'admin-users')).toBe(true)
  })
})
