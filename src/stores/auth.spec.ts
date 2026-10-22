import { createPinia, setActivePinia, type Pinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createApp } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode, UserRole } from '@/core/types'
import type { TokenPayload, UserInfo } from '@/features/auth/types'
import { hasPendingJoinToken } from '@/core/utils/joinToken'
import { useAuthStore } from './auth'

const mocks = vi.hoisted(() => ({
  clearPreferencesSession: vi.fn(),
}))

vi.mock('@/features/user/composables/userPreferencesSession', () => ({
  clearPreferencesSession: mocks.clearPreferencesSession,
}))

const AUTH_STORAGE_KEY = 'william-auth-store'
const JOIN_TOKEN_STORAGE_KEY = 'coaching:join-token'

function createUser(overrides: Partial<UserInfo> = {}): UserInfo {
  return {
    id: 7,
    user_uuid: 'user-uuid-7',
    username: 'william',
    nickname: '威廉',
    role_name: UserRole.USER,
    gender: 'M',
    active_modules: [SystemModuleCode.FOOD_LIB],
    ...overrides,
  }
}

/**
 * 後端已依 ADR-0004 不再於 JSON body 回傳 token 欄位，TokenPayload 型別也已移除它們。
 * 這裡刻意擴充型別模擬「若後端契約意外退化、body 仍夾帶 token 欄位」的情境，
 * 確保 loginSuccess／persistence 仍具備縱深防禦，不會意外序列化任何多餘欄位。
 */
interface LegacyTokenPayloadShape extends TokenPayload {
  access_token: string
  refresh_token: string
  token_type: string
}

function createTokenPayload(user: UserInfo = createUser()): LegacyTokenPayloadShape {
  return {
    access_token: 'access-token-must-not-persist',
    refresh_token: 'refresh-token-must-not-persist',
    token_type: 'bearer',
    user,
  }
}

describe('useAuthStore', () => {
  let pinia: Pinia

  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()

    pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(pinia)
    setActivePinia(pinia)
  })

  it('loginSuccess 只保存 payload.user，不把 access／refresh token 放入 state 或 persistence', () => {
    const payload = createTokenPayload()
    const store = useAuthStore(pinia)

    store.loginSuccess(payload)
    store.$persist()

    expect(store.user).toEqual(payload.user)
    expect(pinia.state.value.auth).toEqual({ user: payload.user })

    const rawPersistedState = localStorage.getItem(AUTH_STORAGE_KEY)
    const persistedState: unknown = JSON.parse(rawPersistedState ?? 'null')
    expect(persistedState).toEqual({ user: payload.user })
    expect(rawPersistedState).not.toContain(payload.access_token)
    expect(rawPersistedState).not.toContain(payload.refresh_token)
  })

  it('refreshSuccess 以最新 user 完整覆寫 session，且 persistence 仍只有 user', () => {
    const initialUser = createUser({
      nickname: '舊暱稱',
      active_modules: [SystemModuleCode.FOOD_LIB],
    })
    const refreshedUser = createUser({
      nickname: null,
      username: 'renewed-user',
      active_modules: [SystemModuleCode.FINANCE],
    })
    const store = useAuthStore(pinia)
    store.loginSuccess(createTokenPayload(initialUser))

    store.refreshSuccess(refreshedUser)
    store.$persist()

    expect(store.user).toEqual(refreshedUser)
    expect(store.user).not.toMatchObject({
      nickname: initialUser.nickname,
      active_modules: initialUser.active_modules,
    })
    expect(pinia.state.value.auth).toEqual({ user: refreshedUser })
    expect(JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? 'null') as unknown).toEqual({
      user: refreshedUser,
    })
  })

  it('persistence hydrate 與寫回都只允許 user，忽略舊資料中的敏感或額外欄位', () => {
    const persistedUser = createUser()
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        user: persistedUser,
        access_token: 'stale-access-token',
        refresh_token: 'stale-refresh-token',
        transient_state: true,
      }),
    )

    const store = useAuthStore(pinia)

    expect(store.user).toEqual(persistedUser)
    expect(pinia.state.value.auth).toEqual({ user: persistedUser })

    store.$persist()
    expect(JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? 'null') as unknown).toEqual({
      user: persistedUser,
    })
  })

  it('logout 一併清掉尚未處理的教練邀請 token', () => {
    const store = useAuthStore(pinia)
    store.loginSuccess(createTokenPayload())
    window.sessionStorage.setItem(JOIN_TOKEN_STORAGE_KEY, 'pending-token')

    store.logout()

    expect(hasPendingJoinToken()).toBe(false)
  })

  it('logout 清空使用者與偏好 session，並恢復訪客 getter', () => {
    const store = useAuthStore(pinia)
    store.loginSuccess(createTokenPayload())

    localStorage.setItem('user_modules:user-uuid-7', '[{}]')
    store.logout()
    store.$persist()

    expect(localStorage.getItem('user_modules:user-uuid-7')).toBeNull()
    expect(store.user).toBeNull()
    expect(store.isLoggedIn).toBe(false)
    expect(store.isAdmin).toBe(false)
    expect(store.roleName).toBe('遊客')
    expect(store.displayName).toBe('未登入')
    expect(store.hasModule(SystemModuleCode.FOOD_LIB)).toBe(false)
    expect(mocks.clearPreferencesSession).toHaveBeenCalledTimes(1)
    expect(mocks.clearPreferencesSession).toHaveBeenCalledWith('user-uuid-7')
    expect(JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? 'null') as unknown).toEqual({
      user: null,
    })
  })

  it('一般使用者的 Role getter 與 Module getter 依正規化後的 active_modules 判斷', () => {
    const store = useAuthStore(pinia)
    store.refreshSuccess(
      createUser({
        role_name: UserRole.USER,
        active_modules: [' diet_log ', 'files'],
      }),
    )

    expect(store.isAdmin).toBe(false)
    expect(store.roleName).toBe('正式會員')
    expect(store.hasModule(SystemModuleCode.DIET_LOG)).toBe(true)
    expect(store.hasModule(SystemModuleCode.FILES)).toBe(true)
    expect(store.hasModule(SystemModuleCode.NOTE)).toBe(false)
  })

  it('管理員不需 active_modules 即可通過所有 Module，並顯示管理員 Role', () => {
    const store = useAuthStore(pinia)
    store.refreshSuccess(
      createUser({
        role_name: UserRole.ADMIN,
        active_modules: [],
      }),
    )

    expect(store.isLoggedIn).toBe(true)
    expect(store.isAdmin).toBe(true)
    expect(store.roleName).toBe('系統管理員')
    expect(Object.values(SystemModuleCode).every((code) => store.hasModule(code))).toBe(true)
  })
})
