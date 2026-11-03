import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode, UserRole } from '@/core/types'

const mocks = vi.hoisted(() => {
  const activeModules = new Set<SystemModuleCode>()
  const authStore = {
    hasModule: vi.fn((code: SystemModuleCode): boolean => activeModules.has(code)),
    isLoggedIn: false,
    user: null as { gender?: string | null; role_name?: string } | null,
  }

  return {
    activeModules,
    alert: vi.fn(() => Promise.resolve()),
    authStore,
    error: vi.fn(),
    warning: vi.fn(),
  }
})

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    createWebHistory: vi.fn(() => actual.createMemoryHistory()),
  }
})

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    warning: mocks.warning,
  },
  ElMessageBox: {
    alert: mocks.alert,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mocks.authStore,
}))

vi.mock('@/stores/localMirrorPreference', () => ({
  useLocalMirrorPreferenceStore: () => ({ hasCompletedSyncPreferenceOnboarding: true }),
}))

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  isPwaStandaloneNow: () => false,
}))

vi.mock('@/layouts/MainLayout.vue', () => ({
  default: { template: '<router-view />' },
}))
vi.mock('@/layouts/AdminLayout.vue', () => ({
  default: { template: '<router-view />' },
}))
vi.mock('@/layouts/BlankLayout.vue', () => ({
  default: { template: '<router-view />' },
}))
vi.mock('@/features/home/views/HomeView.vue', () => ({
  default: { template: '<main>Home</main>' },
}))
vi.mock('@/features/home/views/AboutView.vue', () => ({
  default: { template: '<main>About</main>' },
}))
vi.mock('@/features/auth/views/LoginView.vue', () => ({
  default: { template: '<main>Login</main>' },
}))
vi.mock('@/features/food-library/views/FoodLibraryView.vue', () => ({
  default: { template: '<main>Food Library</main>' },
}))
vi.mock('@/features/admin/views/AdminUserView.vue', () => ({
  default: { template: '<main>Admin Users</main>' },
}))
vi.mock('@/features/restaurant/views/AdminMealSessionView.vue', () => ({
  default: { template: '<main>訂購餐次</main>' },
}))
vi.mock('@/features/restaurant/views/AdminMealSessionItemsView.vue', () => ({
  default: { template: '<main>餐次菜色</main>' },
}))
vi.mock('@/features/restaurant/views/AdminRestaurantSettingsView.vue', () => ({
  default: { template: '<main>餐廳設定</main>' },
}))
vi.mock('@/features/restaurant/views/RestaurantSessionListView.vue', () => ({
  default: { template: '<main>餐廳點餐</main>' },
}))
vi.mock('@/features/restaurant/views/RestaurantSessionMenuView.vue', () => ({
  default: { template: '<main>餐次菜單</main>' },
}))
vi.mock('@/features/restaurant/views/RestaurantCartsView.vue', () => ({
  default: { template: '<main>我的購物車</main>' },
}))
vi.mock('@/features/onboarding/views/OnboardingIntroView.vue', () => ({
  default: { template: '<main>Onboarding</main>' },
}))

import router, { isStaleChunkLoadError } from './index'

function setLoggedOut(): void {
  mocks.authStore.isLoggedIn = false
  mocks.authStore.user = null
  mocks.activeModules.clear()
}

function setLoggedIn(
  role: UserRole = UserRole.USER,
  gender: string | null = 'female',
  activeModules: SystemModuleCode[] = [],
): void {
  mocks.authStore.isLoggedIn = true
  mocks.authStore.user = {
    gender,
    role_name: role,
  }
  mocks.activeModules.clear()
  activeModules.forEach((code) => mocks.activeModules.add(code))
}

describe('application router integration', () => {
  beforeEach(async () => {
    setLoggedOut()
    vi.clearAllMocks()
    await router.replace('/')
  })

  afterAll(async () => {
    await router.replace('/')
  })

  it('註冊所有主要 feature、Admin、Onboarding 與 fallback route', () => {
    const routeNames = router.getRoutes().map(({ name }) => name)

    expect(routeNames).toEqual(
      expect.arrayContaining([
        'home',
        'Analytics',
        'FoodLibrary',
        'ExerciseLibrary',
        'DietLog',
        'WorkoutLog',
        'BodyMetric',
        'Login',
        'UserProfile',
        'NoteList',
        'Finance',
        'admin-users',
        'OnboardingIntro',
      ]),
    )
    expect(router.resolve('/definitely-missing').redirectedFrom).toBeUndefined()
    expect(router.resolve('/definitely-missing').matched).toHaveLength(1)
  })

  it('未登入進入受保護路由時顯示提示並導向登入頁', async () => {
    await router.push('/food-library')

    expect(router.currentRoute.value.path).toBe('/login')
    expect(mocks.warning).toHaveBeenCalledWith('請先登入')
    expect(router.currentRoute.value.meta.title).toBe('登入頁面')
  })

  it.each(['/restaurant', '/restaurant/sessions/1', '/restaurant/carts'])(
    '訪客進入 %s 時導向登入並提示（L2）',
    async (path) => {
      await router.push(path)
      expect(router.currentRoute.value.path).toBe('/login')
      expect(mocks.warning).toHaveBeenCalledExactlyOnceWith('請先登入')
    },
  )

  it.each([
    ['/restaurant', 'restaurant-sessions'],
    ['/restaurant/sessions/1', 'restaurant-session-menu'],
    ['/restaurant/carts', 'restaurant-carts'],
  ])('沒有模組的一般帳號可以進入 %s（L1）', async (path, name) => {
    setLoggedIn()
    await router.push(path)
    expect(router.currentRoute.value.name).toBe(name)
    expect(mocks.alert).not.toHaveBeenCalled()
    expect(mocks.error).not.toHaveBeenCalled()
  })

  it.each(['abc', '0', '-1', '2147483648', '1.5'])(
    '顧客菜單無效 ID %s 導回列表（L10）',
    async (id) => {
      setLoggedIn()
      await router.push(`/restaurant/sessions/${id}`)
      expect(router.currentRoute.value.name).toBe('restaurant-sessions')
    },
  )

  it('登入使用者進入 guest route 時無提示導回首頁', async () => {
    setLoggedIn()

    await router.push('/login')

    expect(router.currentRoute.value.path).toBe('/')
    expect(mocks.warning).not.toHaveBeenCalled()
    expect(mocks.error).not.toHaveBeenCalled()
    expect(mocks.alert).not.toHaveBeenCalled()
  })

  it('缺少基本資料時導向 Onboarding，且 Onboarding 自身不產生 redirect loop', async () => {
    setLoggedIn(UserRole.USER, '   ')

    await router.push('/about')

    expect(router.currentRoute.value.path).toBe('/welcome-profile/intro')
    expect(router.currentRoute.value.meta.title).toBe('歡迎使用')
    expect(mocks.warning).not.toHaveBeenCalled()
  })

  it.each([
    '/admin/restaurant/menu-items',
    '/admin/restaurant/sessions',
    '/admin/restaurant/sessions/18',
    '/admin/restaurant/settings',
  ])('一般使用者進入 %s 時被角色守衛導回首頁（restaurant F2、H2、J18、K11）', async (path) => {
    setLoggedIn(UserRole.USER)

    await router.push(path)

    expect(router.currentRoute.value.path).toBe('/')
    expect(mocks.error).toHaveBeenCalledWith('權限不足')
  })

  it('管理員可直接進入餐次菜色頁並繼承角色限制（J1）', async () => {
    setLoggedIn(UserRole.ADMIN)
    await router.push('/admin/restaurant/sessions/18')
    expect(router.currentRoute.value.name).toBe('admin-restaurant-session-items')
    expect(router.currentRoute.value.params.id).toBe('18')
    expect(router.currentRoute.value.meta).toMatchObject({
      title: '餐次菜色',
      requiresAuth: true,
      allowedRoles: [UserRole.ADMIN],
    })
  })

  it('管理員可進入餐廳設定頁並繼承角色限制（K1）', async () => {
    setLoggedIn(UserRole.ADMIN)
    await router.push('/admin/restaurant/settings')
    expect(router.currentRoute.value.name).toBe('admin-restaurant-settings')
    expect(router.currentRoute.value.meta).toMatchObject({
      title: '餐廳設定',
      requiresAuth: true,
      allowedRoles: [UserRole.ADMIN],
    })
  })

  it.each(['0', '-1', 'abc', '1.5', '9007199254740992'])(
    '無效餐次 id %s 返回餐次列表',
    async (id) => {
      setLoggedIn(UserRole.ADMIN)
      await router.push(`/admin/restaurant/sessions/${id}`)
      expect(router.currentRoute.value.name).toBe('admin-restaurant-sessions')
    },
  )

  it('一般使用者進入 Admin 時顯示角色錯誤並導回首頁', async () => {
    setLoggedIn(UserRole.USER)

    await router.push('/admin/users')

    expect(router.currentRoute.value.path).toBe('/')
    expect(mocks.error).toHaveBeenCalledWith('權限不足')
    expect(mocks.alert).not.toHaveBeenCalled()
  })

  it('缺少功能模組時顯示共用警告對話框並處理關閉 Promise', async () => {
    setLoggedIn()
    mocks.alert.mockRejectedValueOnce(new Error('dialog closed'))

    await router.push('/food-library')
    await Promise.resolve()

    expect(router.currentRoute.value.path).toBe('/')
    expect(mocks.alert).toHaveBeenCalledWith(
      '您尚未開通此模組權限，請升級或聯絡管理員。',
      '權限不足',
      {
        center: true,
        confirmButtonText: '我知道了',
        roundButton: true,
        type: 'warning',
      },
    )
  })

  it('權限完整時進入功能頁，路由 meta 帶有頁面標題（供 App.vue 的 useRouteSeoSync 同步頁面標題）', async () => {
    setLoggedIn(UserRole.USER, 'female', [SystemModuleCode.FOOD_LIB])

    await router.push('/food-library')

    expect(router.currentRoute.value.name).toBe('FoodLibrary')
    expect(router.currentRoute.value.meta.title).toBe('食物資料庫')
    expect(mocks.warning).not.toHaveBeenCalled()
    expect(mocks.error).not.toHaveBeenCalled()
    expect(mocks.alert).not.toHaveBeenCalled()
  })

  it('Admin 可通過父層 Role meta，未知路徑則由 fallback 導回首頁', async () => {
    setLoggedIn(UserRole.ADMIN)

    await router.push('/admin/users')
    expect(router.currentRoute.value.name).toBe('admin-users')
    expect(router.currentRoute.value.meta.title).toBe('用戶管理')

    await router.push('/definitely-missing')
    expect(router.currentRoute.value.path).toBe('/')
    expect(router.currentRoute.value.meta.title).toBe('首頁')
  })
})

describe('isStaleChunkLoadError（部署後懶載入路由指向舊版已消失 chunk 的偵測）', () => {
  it.each([
    'Failed to fetch dynamically imported module: https://example.com/assets/foo-abc123.js',
    'error loading dynamically imported module: https://example.com/assets/foo-abc123.js',
    'Importing a module script failed.',
  ])('辨識出 %s 這類跨瀏覽器的動態載入失敗訊息', (message) => {
    expect(isStaleChunkLoadError(new Error(message))).toBe(true)
  })

  it('一般錯誤（非動態載入失敗）不誤判', () => {
    expect(isStaleChunkLoadError(new Error('Network Error'))).toBe(false)
  })

  it('非 Error 物件（例如字串/undefined）安全回傳 false，不拋例外', () => {
    expect(isStaleChunkLoadError('Failed to fetch dynamically imported module')).toBe(false)
    expect(isStaleChunkLoadError(undefined)).toBe(false)
  })
})
