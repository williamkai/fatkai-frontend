import { enableAutoUnmount, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive, type PropType } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import BottomTabBar from './BottomTabBar.vue'
import BottomNavSheet from './BottomNavSheet.vue'
import { createMenuTestRouter } from '@/router/test/menuTestRouter'
import shopRoutes from '@/features/shop/routes'

const menuTestRouter = createMenuTestRouter()
menuTestRouter.addRoute({ path: '/:pathMatch(.*)*', redirect: '/' })

enableAutoUnmount(afterEach)

const mocks = vi.hoisted(() => ({
  isLoggedIn: false,
  user: null as { username: string } | null,
  isAdmin: false,
  activeModules: new Set<string>(),
  logout: vi.fn(),
  push: vi.fn(),
  route: { path: '/' },
}))
// vi.hoisted 早於本檔案的 import 執行，不能在裡面用到的到 `reactive`；改在這裡（一般敘述、排在 import 之後）補包成 reactive，
// 讓 mocks.route.path 的變動能被元件內的 watch(() => route.path, ...) 偵測到。
mocks.route = reactive(mocks.route)

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    get isLoggedIn(): boolean {
      return mocks.isLoggedIn
    },
    get user(): { username: string } | null {
      return mocks.user
    },
    get isAdmin(): boolean {
      return mocks.isAdmin
    },
    hasModule: (moduleCode: string): boolean => mocks.activeModules.has(moduleCode),
  }),
}))

vi.mock('@/features/auth/composables/useAuth', () => ({
  useAuth: () => ({ logout: mocks.logout }),
}))

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: { value: false } }),
}))

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => mocks.route,
    useRouter: () => ({
      push: mocks.push,
      resolve: (path: string) => menuTestRouter.resolve(path),
    }),
  }
})

const RouterLinkStub = defineComponent({
  name: 'RouterLink',
  props: {
    to: {
      type: [String, Object] as PropType<string | Record<string, unknown>>,
      required: true,
    },
  },
  setup(props, { attrs, slots }) {
    return () => h('a', { ...attrs, href: String(props.to) }, slots.default?.())
  },
})

function mountBar(): ReturnType<typeof mount> {
  return mount(BottomTabBar, {
    attachTo: document.body,
    global: {
      stubs: { RouterLink: RouterLinkStub },
      components: { BottomNavSheet },
    },
  })
}

function clickButtonWithText(text: string): void {
  const button = Array.from(
    document.body.querySelectorAll<HTMLElement>('button[type="button"]'),
  ).find((candidate) => candidate.textContent?.includes(text))
  if (!button) throw new Error(`button not found: ${text}`)
  button.click()
}

describe('BottomTabBar', () => {
  beforeEach(() => {
    shopRoutes.forEach((route): void => {
      menuTestRouter.addRoute({ ...route, path: `/${route.path}` })
    })
    mocks.isLoggedIn = false
    mocks.user = null
    mocks.isAdmin = false
    mocks.activeModules.clear()
    mocks.logout.mockReset()
    mocks.push.mockReset()
    mocks.route.path = '/'
  })

  it('訪客保留五個 tab，關於與 Shop 可從更多抽屜到達', async (): Promise<void> => {
    const wrapper = mountBar()
    const hrefs = wrapper.findAll('a').map((link) => link.attributes('href'))

    expect(hrefs).toEqual(['/', '/guide', '/articles', '/login'])
    expect(wrapper.get('nav').element.children.length).toBe(5)
    expect(wrapper.get('nav').text()).not.toContain('商品目錄')

    clickButtonWithText('更多')
    await nextTick()
    expect(document.body.querySelector('a[href="/about"]')?.textContent).toBe('關於')
    expect(document.body.querySelector('a[href="/shop"]')?.textContent).toBe('商品目錄')
    expect(document.body.querySelector('img[src="/images/shop/supermarket.png"]')).not.toBeNull()
    expect(document.body.textContent).not.toContain('登出')
  })

  it('登入後 Shop 在既有更多抽屜內，不新增底部 tab', async (): Promise<void> => {
    mocks.isLoggedIn = true
    mocks.user = { username: 'kai' }
    const wrapper = mountBar()
    expect(wrapper.get('nav').text()).not.toContain('購物')
    clickButtonWithText('更多')
    await nextTick()
    expect(document.body.querySelector('a[href="/shop"]')?.textContent).toBe('商品目錄')
  })

  it.each([false, true])(
    'Shop 路由停用時，手機入口隱藏（isLoggedIn=%s）',
    async (isLoggedIn): Promise<void> => {
      menuTestRouter.removeRoute('ShopProductList')
      menuTestRouter.removeRoute('ShopProductDetail')
      mocks.isLoggedIn = isLoggedIn
      mocks.user = isLoggedIn ? { username: 'kai' } : null
      mountBar()
      clickButtonWithText('更多')
      await nextTick()
      expect(document.body.querySelector('a[href="/shop"]')).toBeNull()
      expect(document.body.querySelector('a[href="/about"]')).not.toBeNull()
    },
  )

  it('登入且開通對應模組後顯示紀錄／資料庫／筆記 tab，點紀錄能開啟對應清單', async () => {
    mocks.isLoggedIn = true
    mocks.user = { username: 'kai' }
    ;[
      SystemModuleCode.DIET_LOG,
      SystemModuleCode.BODY_METRIC,
      SystemModuleCode.FOOD_LIB,
      SystemModuleCode.NOTE,
    ].forEach((moduleCode) => mocks.activeModules.add(moduleCode))

    mountBar()

    clickButtonWithText('紀錄')
    await nextTick()

    expect(document.body.querySelector('a[href="/diet-log"]')?.textContent).toBe('飲食紀錄')
    // 帳戶動作只屬於「更多」群組，其他群組的抽屜不顯示。
    expect(document.body.textContent).not.toContain('登出')

    clickButtonWithText('筆記')
    await nextTick()

    // 筆記抽屜合併顯示「我的筆記」與「公開文章」兩個項目。
    expect(document.body.querySelector('a[href="/note"]')?.textContent).toBe('我的筆記')
    expect(document.body.querySelector('a[href="/articles"]')?.textContent).toBe('公開文章')
  })

  it('再次點擊同一個 tab 會關閉已展開的抽屜', async () => {
    mocks.isLoggedIn = true
    mocks.user = { username: 'kai' }
    mocks.activeModules.add(SystemModuleCode.NOTE)

    mountBar()

    clickButtonWithText('更多')
    await nextTick()
    expect(document.body.querySelector('.app-z-nav-sheet')).not.toBeNull()

    clickButtonWithText('更多')
    await nextTick()
    expect(document.body.querySelector('.app-z-nav-sheet')).toBeNull()
  })

  it('展開抽屜後換頁（如點擊筆記 tab 直接跳頁），抽屜要自動關閉，不留在新頁面上層', async () => {
    mocks.isLoggedIn = true
    mocks.user = { username: 'kai' }
    mocks.activeModules.add(SystemModuleCode.NOTE)

    mountBar()

    clickButtonWithText('更多')
    await nextTick()
    expect(document.body.querySelector('.app-z-nav-sheet')).not.toBeNull()

    mocks.route.path = '/note'
    await nextTick()

    expect(document.body.querySelector('.app-z-nav-sheet')).toBeNull()
  })

  it('更多面板依身分顯示後台管理／登出（帳戶設定改由頂部齒輪圖示進入，不重複顯示），點登出會呼叫 logout', async () => {
    mocks.isLoggedIn = true
    mocks.user = { username: 'kai' }
    mocks.isAdmin = true

    mountBar()
    clickButtonWithText('更多')
    await nextTick()

    const actionTexts = Array.from(document.body.querySelectorAll('button')).map((button) =>
      button.textContent?.trim(),
    )
    expect(actionTexts).not.toContain('帳戶設定')
    expect(actionTexts).toContain('後台管理')
    expect(actionTexts).toContain('登出')

    clickButtonWithText('登出')
    await nextTick()

    expect(mocks.logout).toHaveBeenCalledTimes(1)
  })
})
