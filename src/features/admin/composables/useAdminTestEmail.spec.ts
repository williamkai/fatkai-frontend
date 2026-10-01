import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TestEmailResult } from '../types'
import { useAdminTestEmail, type UseAdminTestEmailReturn } from './useAdminTestEmail'

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  send: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  adminTestEmailAPI: {
    send: mocks.send,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
    warning: mocks.warning,
  },
}))

function createResult(overrides?: Partial<TestEmailResult>): TestEmailResult {
  return {
    to_email: 'admin@example.com',
    from_email: 'noreply@example.com',
    provider_message_id: 'msg_1',
    sent_at: '2026-09-02T00:00:00Z',
    ...overrides,
  }
}

interface MountedAdminTestEmail {
  state: UseAdminTestEmailReturn
  unmount: () => void
}

function mountAdminTestEmail(): MountedAdminTestEmail {
  let captured: UseAdminTestEmailReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAdminTestEmail()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Admin test email composable was not created')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useAdminTestEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('未輸入信箱時顯示警告，不呼叫 API', async () => {
    const { state, unmount } = mountAdminTestEmail()

    await state.sendTestEmail('   ')

    expect(mocks.send).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledWith('請輸入收件信箱')
    unmount()
  })

  it('成功寄送後更新 lastResult 並提示成功', async () => {
    const result = createResult()
    mocks.send.mockResolvedValueOnce({ data: result, result: true })
    const { state, unmount } = mountAdminTestEmail()

    await state.sendTestEmail(' admin@example.com ')
    await flushPromises()

    expect(mocks.send).toHaveBeenCalledWith({ to_email: 'admin@example.com' })
    expect(state.lastResult.value).toEqual(result)
    expect(mocks.success).toHaveBeenCalledWith(`測試信已寄出至 ${result.to_email}`)
    expect(state.isSending.value).toBe(false)
    unmount()
  })

  it('API 回應 result=false 時顯示錯誤訊息且不更新 lastResult', async () => {
    mocks.send.mockResolvedValueOnce({ message: '設定錯誤', result: false })
    const { state, unmount } = mountAdminTestEmail()

    await state.sendTestEmail('admin@example.com')
    await flushPromises()

    expect(state.lastResult.value).toBeNull()
    expect(mocks.error).toHaveBeenCalledWith('設定錯誤')
    unmount()
  })

  it('L-038：新一次寄送失敗（reject）時清掉上一次的成功結果，不同時顯示成功卡與錯誤', async () => {
    mocks.send.mockResolvedValueOnce({ data: createResult(), result: true })
    const { state, unmount } = mountAdminTestEmail()
    await state.sendTestEmail('admin@example.com')
    expect(state.lastResult.value).not.toBeNull()

    mocks.send.mockRejectedValueOnce(new Error('network down'))
    await state.sendTestEmail('admin@example.com')

    expect(state.lastResult.value).toBeNull()
    unmount()
  })

  it('L-038：新一次寄送進行中就清掉上一次的成功結果', async () => {
    mocks.send.mockResolvedValueOnce({ data: createResult(), result: true })
    const { state, unmount } = mountAdminTestEmail()
    await state.sendTestEmail('admin@example.com')
    let resolveSecond: (value: unknown) => void = () => undefined
    mocks.send.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSecond = resolve
      }),
    )

    const pending = state.sendTestEmail('admin@example.com')

    expect(state.lastResult.value).toBeNull()
    resolveSecond({ message: '失敗', result: false })
    await pending
    unmount()
  })

  it('API 拋出例外時委派 showComposableApiErrorToast', async () => {
    const error = new Error('network down')
    mocks.send.mockRejectedValueOnce(error)
    const { state, unmount } = mountAdminTestEmail()

    await state.sendTestEmail('admin@example.com')
    await flushPromises()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '測試信寄送失敗')
    expect(state.isSending.value).toBe(false)
    unmount()
  })

  it('寄送中重複呼叫會被忽略', async () => {
    let resolveSend: (value: { data: TestEmailResult; result: boolean }) => void = () => undefined
    mocks.send.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSend = resolve
        }),
    )
    const { state, unmount } = mountAdminTestEmail()

    const first = state.sendTestEmail('admin@example.com')
    const second = state.sendTestEmail('admin@example.com')

    resolveSend({ data: createResult(), result: true })
    await Promise.all([first, second])

    expect(mocks.send).toHaveBeenCalledTimes(1)
    unmount()
  })
})
