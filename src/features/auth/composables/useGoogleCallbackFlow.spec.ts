import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TokenPayload, UserInfo } from '../types'
import { useGoogleCallbackFlow, type UseGoogleCallbackFlowReturn } from './useGoogleCallbackFlow'

const mocks = vi.hoisted(() => ({
  abortLoginAfterCancelledAccountSwitch: vi.fn(),
  confirmLocalDataWipe: vi.fn(),
  ensureLocalMirrorOwnership: vi.fn(),
  googleCallback: vi.fn(),
  loginSuccess: vi.fn(),
  redirectAfterAuthLogin: vi.fn(),
  replace: vi.fn(),
  success: vi.fn(),
  route: {
    query: {} as Record<string, string | undefined>,
  },
  useAuth: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success },
}))

vi.mock('./useAuth', () => ({
  useAuth: mocks.useAuth,
}))

vi.mock('./redirectAfterAuthLogin', () => ({
  redirectAfterAuthLogin: mocks.redirectAfterAuthLogin,
}))

vi.mock('@/offline/storage/localMirrorOwnership', () => ({
  ensureLocalMirrorOwnership: mocks.ensureLocalMirrorOwnership,
}))

vi.mock('./accountSwitchGuard', () => ({
  abortLoginAfterCancelledAccountSwitch: mocks.abortLoginAfterCancelledAccountSwitch,
  confirmLocalDataWipe: mocks.confirmLocalDataWipe,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    loginSuccess: mocks.loginSuccess,
  }),
}))

vi.mock('vue-router', () => ({
  useRoute: () => mocks.route,
  useRouter: () => ({
    replace: mocks.replace,
  }),
}))

function createUser(): UserInfo {
  return {
    id: 7,
    user_uuid: 'user-7',
    username: 'william',
    nickname: '威廉',
    role_name: 'user',
    gender: 'male',
    active_modules: ['NOTE'],
  }
}

function createTokenPayload(): TokenPayload {
  return {
    user: createUser(),
  }
}

interface MountedGoogleCallbackFlow {
  state: UseGoogleCallbackFlowReturn
  unmount: () => void
}

function mountGoogleCallbackFlow(): MountedGoogleCallbackFlow {
  let captured: UseGoogleCallbackFlowReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useGoogleCallbackFlow()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Google callback flow was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useGoogleCallbackFlow', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    sessionStorage.clear()
    mocks.ensureLocalMirrorOwnership.mockResolvedValue('ready')
    mocks.abortLoginAfterCancelledAccountSwitch.mockResolvedValue(true)
    mocks.route.query = {}
    mocks.useAuth.mockReturnValue({
      googleCallback: mocks.googleCallback,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('OAuth state 相符時先移除一次性 state，再更新 store 並安全導向', async () => {
    const payload = createTokenPayload()
    sessionStorage.setItem('google_oauth_state', 'expected-state')
    mocks.route.query = {
      code: 'authorization-code',
      state: 'expected-state',
    }
    mocks.googleCallback.mockResolvedValue(payload)
    const { state, unmount } = mountGoogleCallbackFlow()

    await flushPromises()

    expect(sessionStorage.getItem('google_oauth_state')).toBeNull()
    expect(mocks.googleCallback).toHaveBeenCalledWith('authorization-code', 'expected-state')
    expect(mocks.loginSuccess).toHaveBeenCalledWith(payload)
    expect(mocks.ensureLocalMirrorOwnership).toHaveBeenCalledWith(
      payload.user.user_uuid,
      mocks.confirmLocalDataWipe,
    )
    expect(mocks.redirectAfterAuthLogin).toHaveBeenCalledWith(payload.user, true)
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith('登入成功')
    expect(state.isError.value).toBe(false)
    expect(mocks.replace).not.toHaveBeenCalled()
    unmount()
  })

  it('OAuth state 不符時清除已保存 state，且不把 code 送到後端', async () => {
    sessionStorage.setItem('google_oauth_state', 'expected-state')
    mocks.route.query = {
      code: 'authorization-code',
      state: 'attacker-state',
    }
    const { state, unmount } = mountGoogleCallbackFlow()

    await flushPromises()

    expect(sessionStorage.getItem('google_oauth_state')).toBeNull()
    expect(state.isError.value).toBe(true)
    expect(state.statusMessage.value).toBe('OAuth state 驗證失敗，請重新嘗試登入')
    expect(mocks.googleCallback).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(2000)
    expect(mocks.replace).toHaveBeenCalledWith('/login')
    unmount()
  })

  it('Google callback API 失敗時顯示錯誤狀態並延遲導回登入頁', async () => {
    sessionStorage.setItem('google_oauth_state', 'expected-state')
    mocks.route.query = {
      code: 'authorization-code',
      state: 'expected-state',
    }
    mocks.googleCallback.mockResolvedValue(null)
    const { state, unmount } = mountGoogleCallbackFlow()

    await flushPromises()

    expect(state.isError.value).toBe(true)
    expect(state.statusMessage.value).toBe('Google 登入失敗，請重新嘗試')
    expect(mocks.loginSuccess).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(2000)
    expect(mocks.replace).toHaveBeenCalledWith('/login')
    unmount()
  })

  it.each([
    ['access_denied', '已取消 Google 登入'],
    ['server_error', 'Google 登入失敗，請重新嘗試'],
  ])('Google 回傳 error=%s 時顯示對應提示、清除 state 並導回登入頁', async (error, message) => {
    sessionStorage.setItem('google_oauth_state', 'expected-state')
    mocks.route.query = { error, state: 'expected-state' }
    const { state, unmount } = mountGoogleCallbackFlow()

    await flushPromises()

    expect(state.statusMessage.value).toBe(message)
    expect(sessionStorage.getItem('google_oauth_state')).toBeNull()
    expect(mocks.googleCallback).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(2000)
    expect(mocks.replace).toHaveBeenCalledWith('/login')
    unmount()
  })

  it('元件在延遲導向前卸載時會清除 timer', async () => {
    mocks.route.query = {}
    const { state, unmount } = mountGoogleCallbackFlow()

    await flushPromises()
    expect(state.isError.value).toBe(true)
    unmount()

    await vi.advanceTimersByTimeAsync(2000)
    expect(mocks.replace).not.toHaveBeenCalled()
  })
  it('本機 owner 交接失敗時呈現錯誤並導回登入，不建立前端 session', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    sessionStorage.setItem('google_oauth_state', 'expected-state')
    mocks.route.query = { code: 'code', state: 'expected-state' }
    mocks.googleCallback.mockResolvedValue(createTokenPayload())
    mocks.ensureLocalMirrorOwnership.mockRejectedValueOnce(new Error('storage blocked'))
    const { state, unmount } = mountGoogleCallbackFlow()
    await flushPromises()
    expect(state.isError.value).toBe(true)
    expect(state.statusMessage.value).toContain('無法準備本機資料')
    expect(mocks.loginSuccess).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.redirectAfterAuthLogin).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2000)
    expect(mocks.replace).toHaveBeenCalledWith('/login')
    unmount()
    warning.mockRestore()
  })

  it('換帳號時使用者取消清除本機資料：撤銷 session、不建立前端 session，顯示取消訊息並導回登入', async () => {
    sessionStorage.setItem('google_oauth_state', 'expected-state')
    mocks.route.query = { code: 'code', state: 'expected-state' }
    mocks.googleCallback.mockResolvedValue(createTokenPayload())
    mocks.ensureLocalMirrorOwnership.mockResolvedValueOnce('cancelled')
    const { state, unmount } = mountGoogleCallbackFlow()

    await flushPromises()

    expect(mocks.abortLoginAfterCancelledAccountSwitch).toHaveBeenCalledOnce()
    expect(mocks.loginSuccess).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.redirectAfterAuthLogin).not.toHaveBeenCalled()
    expect(state.isError.value).toBe(true)
    expect(state.statusMessage.value).toContain('已取消登入')
    await vi.advanceTimersByTimeAsync(2000)
    expect(mocks.replace).toHaveBeenCalledWith('/login')
    unmount()
  })

  it('撤銷 session 失敗時仍顯示失敗訊息並導回登入，不卡在載入', async () => {
    sessionStorage.setItem('google_oauth_state', 'expected-state')
    mocks.route.query = { code: 'code', state: 'expected-state' }
    mocks.googleCallback.mockResolvedValue(createTokenPayload())
    mocks.ensureLocalMirrorOwnership.mockResolvedValueOnce('cancelled')
    mocks.abortLoginAfterCancelledAccountSwitch.mockResolvedValueOnce(false)
    const { state, unmount } = mountGoogleCallbackFlow()

    await flushPromises()

    expect(mocks.loginSuccess).not.toHaveBeenCalled()
    expect(state.isError.value).toBe(true)
    expect(state.statusMessage.value).toContain('無法取消登入')
    await vi.advanceTimersByTimeAsync(2000)
    expect(mocks.replace).toHaveBeenCalledWith('/login')
    unmount()
  })
})
