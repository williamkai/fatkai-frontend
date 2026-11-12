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
    for (const route of shopRoutes) {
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
})
