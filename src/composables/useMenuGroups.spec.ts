import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount, RouterLinkStub } from '@vue/test-utils'
import type { Router } from 'vue-router'
import { bottomTabGroups, desktopNavGroups } from '@/config/navigation/menuConfig'
import { useMenuGroups } from '@/composables/useMenuGroups'
import { useSiteFeatureMenu } from '@/composables/useSiteFeatureMenu'
import { useHomeHubSections } from '@/features/home/composables/useHomeHubSections'
import HomeHub from '@/features/home/components/HomeHub.vue'

enableAutoUnmount(afterEach)

const mocks = vi.hoisted(() => ({
  isLoggedIn: true,
  router: undefined as Router | undefined,
}))

vi.mock('@/layouts/MainLayout.vue', () => ({ default: { render: (): null => null } }))
vi.mock('@/layouts/AdminLayout.vue', () => ({ default: { render: (): null => null } }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    get isLoggedIn(): boolean {
      return mocks.isLoggedIn
    },
    hasModule: (): boolean => true,
  }),
}))
vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: { value: false } }),
  isPwaStandaloneNow: (): boolean => false,
}))
vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return { ...actual, useRouter: () => mocks.router }
})

afterEach((): void => {
  mocks.router?.options.history.destroy()
  mocks.router = undefined
  vi.unstubAllEnvs()
})

describe('Shop 開關與全站導覽整合', (): void => {
  it.each([
    { value: 'true', isDev: true, enabled: true },
    { value: 'true', isDev: false, enabled: true },
    { value: 'false', isDev: true, enabled: false },
    { value: 'false', isDev: false, enabled: false },
    { value: undefined, isDev: true, enabled: true },
    { value: undefined, isDev: false, enabled: false },
  ])(
    '$value / DEV=$isDev 同步控制路由與所有選單',
    async ({ value, isDev, enabled }): Promise<void> => {
      vi.resetModules()
      vi.stubEnv('VITE_SHOP_ENABLED', value)
      vi.stubEnv('DEV', isDev)
      vi.stubEnv('PROD', !isDev)
      const { default: router } = await import('@/router')
      mocks.router = router
      mocks.isLoggedIn = true

      expect(router.hasRoute('ShopProductList')).toBe(enabled)
      expect(router.hasRoute('ShopProductDetail')).toBe(enabled)
      expect(router.hasRoute('ShopCart')).toBe(enabled)
      expect(router.hasRoute('ShopOrderList')).toBe(enabled)
      for (const [path, name] of [
        ['/shop', 'ShopProductList'],
        ['/shop/products/5', 'ShopProductDetail'],
        ['/shop/cart', 'ShopCart'],
        ['/shop/orders', 'ShopOrderList'],
      ] as const) {
        const route = router.resolve(path)
        if (enabled) {
          expect(route.name).toBe(name)
        } else {
          expect(route.name).toBeUndefined()
          expect(route.matched[route.matched.length - 1]).toMatchObject({
            path: '/:pathMatch(.*)*',
            redirect: '/',
          })
        }
      }

      const desktopLinks = useSiteFeatureMenu()
      const shoppingGroup = desktopLinks.value.find((group) => group.name === '購物')
      expect(shoppingGroup?.children?.some((item) => item.path === '/shop') ?? false).toBe(enabled)
      if (!enabled) expect(shoppingGroup).toBeUndefined()
      expect(shoppingGroup?.children?.some((item) => item.path === '/shop/cart') ?? false).toBe(
        enabled,
      )
      expect(shoppingGroup?.children?.map((item) => item.path) ?? []).toEqual(
        enabled ? ['/shop', '/shop/cart', '/shop/orders'] : [],
      )
      if (enabled) {
        expect(shoppingGroup?.children?.[2]).toMatchObject({
          name: '我的訂單',
          icon: '/images/shop/checklist.png',
        })
      }

      const hub = mount(HomeHub, {
        global: { stubs: { RouterLink: RouterLinkStub, GuideLink: true } },
      })
      const shoppingTab = hub.findAll('button').find((button) => button.text() === '購物')
      expect(shoppingTab !== undefined).toBe(enabled)
      if (shoppingTab) {
        await shoppingTab.trigger('click')
        expect(hub.findAllComponents(RouterLinkStub).map((link) => link.props('to'))).toContain(
          '/shop',
        )
        expect(hub.find('img[src="/images/shop/supermarket.png"]').exists()).toBe(true)
        expect(hub.text()).toContain('探索商品與規格價格')
      }

      const mobileGroups = useMenuGroups(bottomTabGroups).value
      const mobileShopPaths = mobileGroups
        .find((group) => group.name === '更多')
        ?.children.filter((item) => item.path?.startsWith('/shop'))
        .map((item) => item.path)
      expect(mobileShopPaths).toEqual(enabled ? ['/shop', '/shop/cart', '/shop/orders'] : [])
      expect(
        mobileGroups
          .find((group) => group.name === '更多')
          ?.children.some((item) => item.path === '/shop'),
      ).toBe(enabled)
      expect(
        useHomeHubSections(desktopLinks).groups.value.some((group) =>
          group.children.some((item) => item.path === '/shop'),
        ),
      ).toBe(enabled)

      mocks.isLoggedIn = false
      for (const defs of [desktopNavGroups, bottomTabGroups]) {
        const guestPaths = useMenuGroups(defs).value.flatMap((group) =>
          group.children.map((item) => item.path),
        )
        expect(guestPaths).not.toContain('/shop/orders')
        expect(guestPaths.includes('/shop')).toBe(enabled)
        expect(guestPaths.includes('/shop/cart')).toBe(enabled)
      }
      const guestLinks = useSiteFeatureMenu()
      expect(guestLinks.value.some((item) => item.path === '/shop')).toBe(enabled)
      expect(guestLinks.value.some((item) => item.path === '/shop/cart')).toBe(false)
      expect(guestLinks.value.some((item) => item.path === '/articles')).toBe(true)
      expect(
        useHomeHubSections(guestLinks).flatLinks.value.some((item) => item.path === '/shop'),
      ).toBe(enabled)
      const guestHub = mount(HomeHub, {
        global: { stubs: { RouterLink: RouterLinkStub, GuideLink: true } },
      })
      expect(
        guestHub.findAllComponents(RouterLinkStub).some((link) => link.props('to') === '/shop'),
      ).toBe(enabled)
    },
  )
})
