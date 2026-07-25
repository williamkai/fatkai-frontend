import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  EmailVerificationStatus,
  UseEmailVerificationReturn,
} from '../composables/useEmailVerification'
import { PassthroughStub, RouterLinkStub } from '../test/viewStubs'
import VerifyEmailView from './VerifyEmailView.vue'

const mocks = vi.hoisted(() => ({
  useEmailVerification: vi.fn(),
}))

vi.mock('../composables/useEmailVerification', () => ({
  useEmailVerification: mocks.useEmailVerification,
}))

function createVerificationState(
  status: EmailVerificationStatus = 'loading',
): UseEmailVerificationReturn {
  return {
    status: ref(status),
    message: ref('正在驗證您的信箱，請稍候...'),
    countdown: ref(5),
  }
}

function mountView(state: UseEmailVerificationReturn) {
  mocks.useEmailVerification.mockReturnValue(state)
  return mount(VerifyEmailView, {
    global: {
      stubs: {
        BaseCard: PassthroughStub,
        ElIcon: true,
        IEpCheck: true,
        IEpClose: true,
        RouterLink: RouterLinkStub,
      },
    },
  })
}

describe('VerifyEmailView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loading、success、error 三種狀態只顯示對應內容', async () => {
    const state = createVerificationState()
    const wrapper = mountView(state)
    expect(wrapper.text()).toContain('驗證中')
    expect(wrapper.text()).not.toContain('驗證失敗')

    state.status.value = 'success'
    state.message.value = '驗證成功，請至登入頁面登入'
    state.countdown.value = 3
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('驗證成功！')
    expect(wrapper.get('a[data-to="/login"]').text()).toContain('3s')

    state.status.value = 'error'
    state.message.value = '驗證失敗'
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('重新發送驗證信')
    expect(wrapper.get('a[data-to="/resend-verification"]').attributes('data-to')).toBe(
      '/resend-verification',
    )
  })
})
