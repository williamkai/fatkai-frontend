import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it } from 'vitest'
import homeRoutes from '@/features/home/routes'
import shopRoutes from './routes'

describe('公開 Shop routes', (): void => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', children: shopRoutes }],
  })

  it('列表與詳情使用可直接到達的公開路徑', (): void => {
    expect(router.resolve('/shop').name).toBe('ShopProductList')
    expect(router.resolve('/shop/cart').name).toBe('ShopCart')
    const detail = router.resolve('/shop/products/5')
    expect(detail.name).toBe('ShopProductDetail')
    expect(detail.params.id).toBe('5')
  })

  it('存取與新手引導設定和公開文章一致，不新增登入或模組限制', (): void => {
    const publicNoteMeta = homeRoutes.find((route) => route.name === 'PublicNoteList')!.meta!
    for (const route of shopRoutes.filter((route) => !route.meta?.requiresAuth)) {
      for (const key of [
        'requiresAuth',
        'requiresGuest',
        'allowedRoles',
        'requiredModule',
        'requiredModulesAny',
        'requiredModulesAll',
        'skipGenderGate',
        'skipSyncPreferenceGate',
      ]) {
        expect(route.meta?.[key]).toEqual(publicNoteMeta[key])
      }
    }
  })

  it('結帳、我的訂單與訂單詳情要求登入，但不限制模組', (): void => {
    for (const [path, name, title] of [
      ['/shop/checkout', 'ShopCheckout', '結帳'],
      ['/shop/orders', 'ShopOrderList', '我的訂單'],
      ['/shop/orders/SH202611122345ABCD', 'ShopOrderDetail', '訂單詳情'],
    ]) {
      const route = router.resolve(path!)
      expect(route.name).toBe(name)
      expect(route.meta).toMatchObject({ title, requiresAuth: true })
      expect(route.meta.requiredModule).toBeUndefined()
    }
  })
})
