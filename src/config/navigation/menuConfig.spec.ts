import { describe, expect, it } from 'vitest'
import { createMenuTestRouter } from '@/router/test/menuTestRouter'
import shopRoutes from '@/features/shop/routes'
import { bottomTabGroups, buildMenuGroups, desktopNavGroups, menuItemRegistry } from './menuConfig'

describe('menuItemRegistry', () => {
  const router = createMenuTestRouter()
  shopRoutes.forEach((route): void => {
    router.addRoute({ ...route, path: `/${route.path}` })
  })

  // 選單可見性讀的是實際路由與其 meta，新增 registry 項目時必須有對應路由。
  it.each(Object.values(menuItemRegistry).map((item) => [item.name, item.path]))(
    '%s（%s）對得到實際路由',
    (_name, path) => {
      expect(router.resolve(path).matched.length).toBeGreaterThan(0)
    },
  )

  it('商品目錄、購物車與我的訂單依序放在購物及手機更多群組，不新增底部 tab', (): void => {
    const context = { canAccess: (): boolean => true }
    const desktop = buildMenuGroups(desktopNavGroups, context)
    const mobile = buildMenuGroups(bottomTabGroups, context)

    expect(desktop.find((group) => group.name === '購物')?.children).toEqual([
      menuItemRegistry.shop,
      menuItemRegistry.shopCart,
      menuItemRegistry.shopOrders,
    ])
    expect(desktop[desktop.length - 2]?.name).toBe('理財')
    expect(desktop[desktop.length - 1]?.name).toBe('購物')
    const mobileMore = mobile.find((group) => group.name === '更多')?.children
    expect(mobileMore).toContainEqual(menuItemRegistry.shop)
    expect(mobileMore).toContainEqual(menuItemRegistry.shopCart)
    expect(
      mobileMore?.filter((item) => item.path.startsWith('/shop')).map((item) => item.path),
    ).toEqual(['/shop', '/shop/cart', '/shop/orders'])
    expect(mobile.map((group) => group.name)).toEqual(['紀錄', '資料庫', '筆記/文章', '更多'])
  })
})
