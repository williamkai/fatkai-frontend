import { mount } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseRegistrationFlowReturn } from '../composables/useRegistrationFlow'
import {
  createTurnstileFieldStub,
  ElButtonStub,
  ElFormStub,
  ElInputStub,
  PassthroughStub,
  RouterLinkStub,
} from '../test/viewStubs'
import RegisterView from './RegisterView.vue'

const mocks = vi.hoisted(() => ({
  submitRegister: vi.fn(),
  turnstileReset: vi.fn(),
  useRegistrationFlow: vi.fn(),
}))

vi.mock('../composables/useRegistrationFlow', () => ({
  useRegistrationFlow: mocks.useRegistrationFlow,
}))

function createRegistrationState(): UseRegistrationFlowReturn {
  return {
    isLoading: ref(false),
    registerForm: reactive({
      username: '',
      email: '',
    }),
    turnstileToken: ref(''),
    submitRegister: mocks.submitRegister,
  }
}

function mountView(state: UseRegistrationFlowReturn) {
  mocks.useRegistrationFlow.mockReturnValue(state)
  return mount(RegisterView, {
    global: {
      stubs: {
        BaseCard: PassthroughStub,
        ElButton: ElButtonStub,
        ElForm: ElFormStub,
        ElFormItem: PassthroughStub,
        ElIcon: true,
        ElInput: ElInputStub,
        IEpCircleCheck: true,
        IEpLock: true,
        IEpMessage: true,
        IEpUser: true,
        RouterLink: RouterLinkStub,
        TurnstileField: createTurnstileFieldStub(mocks.turnstileReset),
      },
    },
  })
}

describe('RegisterView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.submitRegister.mockImplementation(
      async (_form, reset: () => void): Promise<void> => reset(),
    )
  })

  it.each([
    ['register-username', 'username', '帳號'],
    ['register-email', 'email', '電子信箱'],
  ])('%s 的 label、id 與 name 正確關聯', (id, name, label) => {
    const wrapper = mountView(createRegistrationState())

    expect(wrapper.get(`label[for="${id}"]`).text()).toBe(label)
    expect(wrapper.get(`#${id}`).attributes('name')).toBe(name)
  })

  it('註冊頁不再有密碼欄位（密碼於驗證信連結頁由本人設定）', () => {
    const wrapper = mountView(createRegistrationState())

    expect(wrapper.find('input[type="password"]').exists()).toBe(false)
    expect(wrapper.find('#register-password').exists()).toBe(false)
    expect(wrapper.find('#register-confirm-password').exists()).toBe(false)
    expect(wrapper.text()).toContain('設定登入密碼')
  })

  it('submit 委派 registration flow 且 reset callback 連到 TurnstileField', async () => {
    const state = createRegistrationState()
    const wrapper = mountView(state)

    await wrapper.get('form').trigger('submit')

    expect(state.submitRegister).toHaveBeenCalledTimes(1)
    expect(mocks.turnstileReset).toHaveBeenCalledTimes(1)
  })

  it('loading 時顯示處理中並停用註冊按鈕', async () => {
    const state = createRegistrationState()
    state.isLoading.value = true
    const wrapper = mountView(state)
    const button = wrapper.get('button[type="submit"]')

    expect(button.text()).toBe('處理中...')
    expect(button.attributes('disabled')).toBeDefined()
  })

  it('帳號、信箱與驗證 token 更新註冊 flow，送出接收已掛載的表單', async () => {
    const state = createRegistrationState()
    const wrapper = mountView(state)
    await wrapper.get('#register-username').setValue('kai')
    await wrapper.get('#register-email').setValue('kai@example.com')
    wrapper.getComponent({ name: 'TurnstileField' }).vm.$emit('update:modelValue', 'verified')
    expect(state.registerForm).toEqual({ username: 'kai', email: 'kai@example.com' })
    expect(state.turnstileToken.value).toBe('verified')
    await wrapper.get('form').trigger('submit')
    expect(mocks.submitRegister).toHaveBeenCalledWith(
      expect.objectContaining({ validate: expect.any(Function) }),
      expect.any(Function),
    )
    expect(mocks.turnstileReset).toHaveBeenCalledOnce()
    wrapper.unmount()
  })
})
