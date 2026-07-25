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
      password: '',
      confirmPassword: '',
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
    ['register-password', 'password', '密碼'],
    ['register-confirm-password', 'confirmPassword', '確認密碼'],
  ])('%s 的 label、id 與 name 正確關聯', (id, name, label) => {
    const wrapper = mountView(createRegistrationState())

    expect(wrapper.get(`label[for="${id}"]`).text()).toBe(label)
    expect(wrapper.get(`#${id}`).attributes('name')).toBe(name)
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
})
