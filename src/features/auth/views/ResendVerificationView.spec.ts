import { mount } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseResendVerificationFlowReturn } from '../composables/useResendVerificationFlow'
import {
  createTurnstileFieldStub,
  ElButtonStub,
  ElFormStub,
  ElInputStub,
  PassthroughStub,
  RouterLinkStub,
} from '../test/viewStubs'
import ResendVerificationView from './ResendVerificationView.vue'

const mocks = vi.hoisted(() => ({
  submitResend: vi.fn(),
  turnstileReset: vi.fn(),
  useResendVerificationFlow: vi.fn(),
}))

vi.mock('../composables/useResendVerificationFlow', () => ({
  useResendVerificationFlow: mocks.useResendVerificationFlow,
}))

function createResendState(): UseResendVerificationFlowReturn {
  return {
    isLoading: ref(false),
    isSent: ref(false),
    form: reactive({
      email: '',
    }),
    turnstileToken: ref(''),
    submitResend: mocks.submitResend,
  }
}

function mountView(state: UseResendVerificationFlowReturn) {
  mocks.useResendVerificationFlow.mockReturnValue(state)
  return mount(ResendVerificationView, {
    global: {
      stubs: {
        BaseCard: PassthroughStub,
        ElButton: ElButtonStub,
        ElForm: ElFormStub,
        ElFormItem: PassthroughStub,
        ElIcon: true,
        ElInput: ElInputStub,
        IEpMessage: true,
        RouterLink: RouterLinkStub,
        TurnstileField: createTurnstileFieldStub(mocks.turnstileReset),
      },
    },
  })
}

describe('ResendVerificationView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.submitResend.mockImplementation(
      async (_form, reset: () => void): Promise<void> => reset(),
    )
  })

  it('Email label 正確關聯 input，並保留 name／autocomplete', () => {
    const wrapper = mountView(createResendState())
    const input = wrapper.get('#resend-verification-email')

    expect(wrapper.get('label[for="resend-verification-email"]').text()).toBe('電子信箱')
    expect(input.attributes('name')).toBe('email')
    expect(input.attributes('autocomplete')).toBe('email')
  })

  it('submit 委派 resend flow 且 reset callback 連到 TurnstileField', async () => {
    const state = createResendState()
    const wrapper = mountView(state)

    await wrapper.get('form').trigger('submit')

    expect(state.submitResend).toHaveBeenCalledTimes(1)
    expect(mocks.turnstileReset).toHaveBeenCalledTimes(1)
  })

  it('成功後切換為防帳號枚舉說明，並提供返回登入頁連結', async () => {
    const state = createResendState()
    const wrapper = mountView(state)
    state.isSent.value = true
    await wrapper.vm.$nextTick()

    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.text()).toContain('如果該信箱已註冊且尚未驗證')
    expect(wrapper.get('a[data-to="/login"]').text()).toBe('返回登入頁')
  })
})
