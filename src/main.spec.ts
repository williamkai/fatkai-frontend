import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AuthHandlers } from '@/core/http/request'
import type { UserInfo } from '@/features/auth/types'
import type { UserDetail } from '@/features/user/types'

const mocks = vi.hoisted(() => {
  const app = {
    mount: vi.fn(),
    use: vi.fn(),
  }
  const pinia = {
    use: vi.fn(),
  }
  const head = Symbol('head')
  const authStore = {
    isLoggedIn: false,
    logout: vi.fn(),
    refreshSuccess: vi.fn(),
  }

  return {
    app,
    applyUserDetailToAuthStore: vi.fn(),
    authHandlers: null as AuthHandlers | null,
    authStore,
    createApp: vi.fn(() => app),
    createHead: vi.fn(() => head),
    createPinia: vi.fn(() => pinia),
    error: vi.fn(),
    unsubscribeBrowserPushOnly: vi.fn(() => Promise.resolve()),
    getMe: vi.fn(),
    head,
    persistedstate: Symbol('persistedstate'),
    pinia,
    refreshTokenIfSessionDriftedOnUserDetail: vi.fn(() => Promise.resolve()),
    router: Symbol('router'),
    syncFromUserDetail: vi.fn(),
    setAuthHandlers: vi.fn((handlers: AuthHandlers): void => {
      mocks.authHandlers = handlers
    }),
  }
})

vi.mock('vue', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue')>()
  return {
    ...actual,
    createApp: mocks.createApp,
  }
})

vi.mock('pinia', async (importOriginal) => {
  const actual = await importOriginal<typeof import('pinia')>()
  return {
    ...actual,
    createPinia: mocks.createPinia,
  }
})

vi.mock('pinia-plugin-persistedstate', () => ({
  default: mocks.persistedstate,
}))
vi.mock('@unhead/vue/client', () => ({
  createHead: mocks.createHead,
}))
vi.mock('./App.vue', () => ({ default: { name: 'AppStub' } }))
vi.mock('./router', () => ({ default: mocks.router }))
vi.mock('@/core/http/request', () => ({
  default: { setAuthHandlers: mocks.setAuthHandlers },
}))
vi.mock('@/features/notification/composables/browserPushUnsubscribe', () => ({
  unsubscribeBrowserPushOnly: mocks.unsubscribeBrowserPushOnly,
}))
vi.mock('@/features/user/api', () => ({
  userAPI: { getMe: mocks.getMe },
}))
vi.mock('@/features/user/composables/userDetailSession', () => ({
  applyUserDetailToAuthStore: mocks.applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail: mocks.refreshTokenIfSessionDriftedOnUserDetail,
}))
vi.mock('@/features/user/composables/userPreferencesSession', () => ({
  syncFromUserDetail: mocks.syncFromUserDetail,
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mocks.authStore,
}))
vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error },
}))

const user: UserInfo = {
  id: 7,
  user_uuid: 'user-7',
  username: 'kai',
  nickname: 'Kai',
  role_name: 'user',
  gender: 'M',
  active_modules: ['FOOD_LIB'],
}

const detail: UserDetail = {
  id: 7,
  user_uuid: 'user-7',
  username: 'kai',
  email: 'kai@example.com',
  is_active: true,
  role_name: 'user',
  active_modules: ['FOOD_LIB'],
  profile: null,
}

async function importMainAndWaitForMount(): Promise<void> {
  await import('./main')
  await vi.waitFor(() => {
    expect(mocks.app.mount).toHaveBeenCalledWith('#app')
  })
}

describe('application bootstrap', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    mocks.authHandlers = null
    mocks.authStore.isLoggedIn = false
    mocks.getMe.mockResolvedValue({
      result: true,
      data: detail,
    })
    mocks.refreshTokenIfSessionDriftedOnUserDetail.mockResolvedValue(undefined)
    mocks.app.use.mockReturnValue(mocks.app)
  })

  it('註冊 Pinia persistence 與 auth handlers，未登入時直接掛載 router', async () => {
    await importMainAndWaitForMount()

    expect(mocks.createApp).toHaveBeenCalledTimes(1)
    expect(mocks.createPinia).toHaveBeenCalledTimes(1)
    expect(mocks.createHead).toHaveBeenCalledTimes(1)
    expect(mocks.pinia.use).toHaveBeenCalledWith(mocks.persistedstate)
    expect(mocks.app.use).toHaveBeenNthCalledWith(1, mocks.pinia)
    expect(mocks.app.use).toHaveBeenNthCalledWith(2, mocks.head)
    expect(mocks.app.use).toHaveBeenNthCalledWith(3, mocks.router)
    expect(mocks.getMe).not.toHaveBeenCalled()
    expect(mocks.setAuthHandlers).toHaveBeenCalledTimes(1)
  })

  it('登入快取存在時先掛載應用程式，不等待即在背景同步最新使用者與權限', async () => {
    mocks.authStore.isLoggedIn = true

    await importMainAndWaitForMount()
    await vi.waitFor(() => {
      expect(mocks.syncFromUserDetail).toHaveBeenCalledWith(detail)
    })

    expect(mocks.getMe).toHaveBeenCalledTimes(1)
    expect(mocks.refreshTokenIfSessionDriftedOnUserDetail).toHaveBeenCalledWith(detail)
    expect(mocks.applyUserDetailToAuthStore).toHaveBeenCalledWith(detail)
    // 掛載不等待背景同步：mount 必須先於同步鏈中的每一步被呼叫
    expect(mocks.app.mount.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.refreshTokenIfSessionDriftedOnUserDetail.mock.invocationCallOrder[0]!,
    )
    expect(mocks.refreshTokenIfSessionDriftedOnUserDetail.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.applyUserDetailToAuthStore.mock.invocationCallOrder[0]!,
    )
  })

  it('語意失敗即使夾帶 data 也不污染 session，並留下診斷警告', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mocks.authStore.isLoggedIn = true
    mocks.getMe.mockResolvedValue({
      result: false,
      code: 'SESSION_STALE',
      message: 'session stale',
      data: detail,
    })

    await importMainAndWaitForMount()

    expect(mocks.refreshTokenIfSessionDriftedOnUserDetail).not.toHaveBeenCalled()
    expect(mocks.applyUserDetailToAuthStore).not.toHaveBeenCalled()
    expect(mocks.syncFromUserDetail).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledWith(
      '[bootstrap] 無法同步持久化 session，保留目前快取',
      'session stale',
    )
    warn.mockRestore()
  })

  it('暫時性同步錯誤保留快取、留下診斷資訊，仍完成掛載', async () => {
    const error = new Error('network down')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mocks.authStore.isLoggedIn = true
    mocks.getMe.mockRejectedValue(error)

    await importMainAndWaitForMount()

    expect(mocks.applyUserDetailToAuthStore).not.toHaveBeenCalled()
    expect(mocks.syncFromUserDetail).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledWith('[bootstrap] 同步持久化 session 失敗，保留目前快取', error)
    expect(mocks.app.use).toHaveBeenCalledWith(mocks.router)
    warn.mockRestore()
  })

  it('auth handlers 更新使用者並在認證失敗清除 session', async () => {
    await importMainAndWaitForMount()
    const handlers = mocks.authHandlers
    expect(handlers).not.toBeNull()

    handlers?.onRefreshSuccess?.({ user })
    handlers?.onAuthFail?.()

    expect(mocks.authStore.refreshSuccess).toHaveBeenCalledWith(user)
    expect(mocks.authStore.logout).toHaveBeenCalledTimes(1)
  })

  it('被動登出先取消瀏覽器端推播訂閱再導向 /login?expired=1', async () => {
    const location = { href: '' }
    vi.stubGlobal('location', location)
    await importMainAndWaitForMount()

    await mocks.authHandlers?.onAuthFail?.()

    expect(mocks.unsubscribeBrowserPushOnly).toHaveBeenCalledTimes(1)
    expect(mocks.authStore.logout.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.unsubscribeBrowserPushOnly.mock.invocationCallOrder[0]!,
    )
    expect(location.href).toBe('/login?expired=1')
    vi.unstubAllGlobals()
  })

  it('L2：logout 或取消訂閱拋錯時仍一定導向 /login?expired=1', async () => {
    const location = { href: '' }
    vi.stubGlobal('location', location)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await importMainAndWaitForMount()

    mocks.authStore.logout.mockImplementationOnce(() => {
      throw new Error('logout boom')
    })
    await mocks.authHandlers?.onAuthFail?.()
    expect(location.href).toBe('/login?expired=1')

    location.href = ''
    mocks.unsubscribeBrowserPushOnly.mockRejectedValueOnce(new Error('unsub boom'))
    await mocks.authHandlers?.onAuthFail?.()
    expect(location.href).toBe('/login?expired=1')

    warn.mockRestore()
    vi.unstubAllGlobals()
  })
})
