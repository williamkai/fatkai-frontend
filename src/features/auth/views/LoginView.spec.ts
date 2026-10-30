import { mount } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseLoginFlowReturn } from '../composables/useLoginFlow'
import {
  createTurnstileFieldStub,
  ElButtonStub,
  ElFormStub,
  ElInputStub,
  PassthroughStub,
  RouterLinkStub,
} from '../test/viewStubs'
import LoginView from './LoginView.vue'

const mocks = vi.hoisted(() => ({
  startGoogleLogin: vi.fn(),
  submitLogin: vi.fn(),
  turnstileReset: vi.fn(),
  useLoginFlow: vi.fn(),
}))

vi.mock('../composables/useLoginFlow', () => ({
  useLoginFlow: mocks.useLoginFlow,
}))

function createLoginState(): UseLoginFlowReturn {
  return {
    isLoading: ref(false),
    loginForm: reactive({
      username: '',
      password: '',
    }),
    turnstileToken: ref(''),
    submitLogin: mocks.submitLogin,
    startGoogleLogin: mocks.startGoogleLogin,
  }
}

function mountView(state: UseLoginFlowReturn) {
  mocks.useLoginFlow.mockReturnValue(state)
  return mount(LoginView, {
    global: {
      stubs: {
        BaseCard: PassthroughStub,
        ElButton: ElButtonStub,
        ElDivider: true,
        ElForm: ElFormStub,
        ElFormItem: PassthroughStub,
        ElIcon: true,
        ElInput: ElInputStub,
        IEpLock: true,
        IEpUser: true,
        RouterLink: RouterLinkStub,
        TurnstileField: createTurnstileFieldStub(mocks.turnstileReset),
      },
    },
  })
}

function findButtonByText(
  wrapper: ReturnType<typeof mountView>,
  text: string,
): ReturnType<typeof wrapper.get> {
  const button = wrapper.findAll('button').find((item) => item.text().includes(text))
  if (!button) throw new Error(`Button not found: ${text}`)
  return button
}

describe('LoginView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.submitLogin.mockImplementation(async (_form, reset: () => void): Promise<void> => reset())
  })

  it('帳號與密碼 label 正確關聯 input，並保留 autocomplete 契約', () => {
    const wrapper = mountView(createLoginState())

    expect(wrapper.get('label[for="login-username"]').text()).toBe('帳號')
    expect(wrapper.get('#login-username').attributes('name')).toBe('username')
    expect(wrapper.get('#login-username').attributes('autocomplete')).toBe('username')
    expect(wrapper.get('label[for="login-password"]').text()).toBe('密碼')
    expect(wrapper.get('#login-password').attributes('name')).toBe('password')
    expect(wrapper.get('#login-password').attributes('autocomplete')).toBe('current-password')
  })

  it('form submit 委派 login flow 且 reset callback 連到 TurnstileField', async () => {
    const state = createLoginState()
    const wrapper = mountView(state)

    await wrapper.get('form').trigger('submit')

    expect(state.submitLogin).toHaveBeenCalledTimes(1)
    expect(mocks.turnstileReset).toHaveBeenCalledTimes(1)
  })

  it('Google 按鈕委派 flow，loading 時兩個登入按鈕皆停用', async () => {
    const state = createLoginState()
    const wrapper = mountView(state)

    await findButtonByText(wrapper, '使用 Google 登入').trigger('click')
    expect(state.startGoogleLogin).toHaveBeenCalledTimes(1)

    state.isLoading.value = true
    await wrapper.vm.$nextTick()
    expect(findButtonByText(wrapper, '驗證中...').attributes('disabled')).toBeDefined()
    expect(findButtonByText(wrapper, '使用 Google 登入').attributes('disabled')).toBeDefined()
  })

  it('輸入帳密與 Turnstile token 更新 flow 狀態，送出使用已掛載表單並可重設驗證', async () => {
    const state = createLoginState()
    const wrapper = mountView(state)
    await wrapper.get('#login-username').setValue('kai')
    await wrapper.get('#login-password').setValue('Secret123')
    wrapper.getComponent({ name: 'TurnstileField' }).vm.$emit('update:modelValue', 'verified')
    expect(state.loginForm).toEqual({ username: 'kai', password: 'Secret123' })
    expect(state.turnstileToken.value).toBe('verified')
    await wrapper.get('form').trigger('submit')
    expect(mocks.submitLogin).toHaveBeenCalledWith(
      expect.objectContaining({ validate: expect.any(Function) }),
      expect.any(Function),
    )
    expect(mocks.turnstileReset).toHaveBeenCalledOnce()
    wrapper.unmount()
  })
})
