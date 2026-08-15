import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useEmailVerification, type UseEmailVerificationReturn } from './useEmailVerification'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  route: {
    query: {} as Record<string, string | undefined>,
  },
  useAuth: vi.fn(),
  verifyEmail: vi.fn(),
}))

vi.mock('./useAuth', () => ({
  useAuth: mocks.useAuth,
}))

vi.mock('vue-router', () => ({
  useRoute: () => mocks.route,
  useRouter: () => ({
    push: mocks.push,
  }),
}))

interface MountedEmailVerification {
  state: UseEmailVerificationReturn
  unmount: () => void
}

function mountEmailVerification(): MountedEmailVerification {
  let captured: UseEmailVerificationReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useEmailVerification()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Email verification composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useEmailVerification', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    mocks.route.query = {}
    mocks.verifyEmail.mockResolvedValue(true)
    mocks.useAuth.mockReturnValue({
      verifyEmail: mocks.verifyEmail,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('缺少 token 時直接顯示可理解錯誤且不呼叫 API', async () => {
    const { state, unmount } = mountEmailVerification()
    await flushPromises()

    expect(state.status.value).toBe('error')
    expect(state.message.value).toContain('缺少驗證碼')
    expect(mocks.verifyEmail).not.toHaveBeenCalled()
    unmount()
  })

  it('驗證成功後倒數五秒導向登入頁', async () => {
    mocks.route.query = { token: 'verify-token' }
    const { state, unmount } = mountEmailVerification()
    await flushPromises()

    expect(mocks.verifyEmail).toHaveBeenCalledWith({ token: 'verify-token' })
    expect(state.status.value).toBe('success')
    expect(state.message.value).toContain('驗證成功')

    await vi.advanceTimersByTimeAsync(4000)
    expect(state.countdown.value).toBe(1)
    expect(mocks.push).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1000)
    expect(state.countdown.value).toBe(0)
    expect(mocks.push).toHaveBeenCalledWith('/login')
    unmount()
  })

  it('驗證失敗時不啟動倒數並顯示失敗狀態', async () => {
    mocks.route.query = { token: 'expired-token' }
    mocks.verifyEmail.mockResolvedValueOnce(false)
    const { state, unmount } = mountEmailVerification()
    await flushPromises()

    expect(state.status.value).toBe('error')
    expect(state.message.value).toContain('連結可能已過期')
    await vi.advanceTimersByTimeAsync(5000)
    expect(state.countdown.value).toBe(5)
    expect(mocks.push).not.toHaveBeenCalled()
    unmount()
  })

  it('成功後離開頁面會清除倒數 timer，不再背景導向', async () => {
    mocks.route.query = { token: 'verify-token' }
    const { state, unmount } = mountEmailVerification()
    await flushPromises()
    unmount()

    await vi.advanceTimersByTimeAsync(5000)

    expect(state.countdown.value).toBe(5)
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('API 回應前就離開頁面：回應成功也不會啟動倒數或背景導向', async () => {
    mocks.route.query = { token: 'verify-token' }
    let resolveVerify: (value: boolean) => void = () => {}
    mocks.verifyEmail.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          resolveVerify = resolve
        }),
    )

    const { state, unmount } = mountEmailVerification()
    unmount()
    resolveVerify(true)
    await flushPromises()

    expect(state.status.value).toBe('loading')
    await vi.advanceTimersByTimeAsync(5000)
    expect(state.countdown.value).toBe(5)
    expect(mocks.push).not.toHaveBeenCalled()
  })
})
