import { mount } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  CompleteRegistrationStatus,
  UseCompleteRegistrationReturn,
} from '../composables/useCompleteRegistration'
import {
  ElButtonStub,
  ElFormStub,
  ElInputStub,
  PassthroughStub,
  RouterLinkStub,
} from '../test/viewStubs'
import CompleteRegistrationView from './CompleteRegistrationView.vue'

const mocks = vi.hoisted(() => ({
  submit: vi.fn(),
  useCompleteRegistration: vi.fn(),
}))

vi.mock('../composables/useCompleteRegistration', () => ({
  useCompleteRegistration: mocks.useCompleteRegistration,
}))

function createState(
  status: CompleteRegistrationStatus = 'form',
  message = '',
): UseCompleteRegistrationReturn {
  return {
    status: ref(status),
    message: ref(message),
    isSubmitting: ref(false),
    countdown: ref(5),
    form: reactive({ password: '', confirmPassword: '' }),
    submit: mocks.submit,
  }
}

function mountView(state: UseCompleteRegistrationReturn) {
  mocks.useCompleteRegistration.mockReturnValue(state)
  return mount(CompleteRegistrationView, {
    global: {
      stubs: {
        BaseCard: PassthroughStub,
        ElButton: ElButtonStub,
        ElForm: ElFormStub,
        ElFormItem: PassthroughStub,
        ElIcon: true,
        ElInput: ElInputStub,
        IEpCheck: true,
        IEpCircleCheck: true,
        IEpClose: true,
        IEpLock: true,
        RouterLink: RouterLinkStub,
      },
    },
  })
}

describe('CompleteRegistrationView（驗證信連結頁設定密碼）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('form：顯示密碼與確認密碼欄位（label、id 與 name 關聯），送出委派 composable', async () => {
    const wrapper = mountView(createState('form'))

    expect(wrapper.text()).toContain('設定登入密碼')
    expect(wrapper.get('label[for="complete-password"]').text()).toBe('密碼')
    expect(wrapper.get('#complete-password').attributes('name')).toBe('password')
    expect(wrapper.get('label[for="complete-confirm-password"]').text()).toBe('確認密碼')
    expect(wrapper.get('#complete-confirm-password').attributes('name')).toBe('confirmPassword')

    await wrapper.get('form').trigger('submit')

    expect(mocks.submit).toHaveBeenCalledTimes(1)
  })

  it('form：顯示可重試錯誤；送出中停用按鈕並顯示處理中', async () => {
    const state = createState('form', '密碼必須包含至少一個大寫字母')
    state.isSubmitting.value = true
    const wrapper = mountView(state)
    const button = wrapper.get('button[type="submit"]')

    expect(wrapper.get('[data-test="submit-error"]').text()).toBe('密碼必須包含至少一個大寫字母')
    expect(button.text()).toBe('處理中...')
    expect(button.attributes('disabled')).toBeDefined()
  })

  it('success：顯示註冊完成與倒數，並連到登入頁', () => {
    const state = createState('success')
    state.countdown.value = 3
    const wrapper = mountView(state)

    expect(wrapper.text()).toContain('註冊完成！')
    expect(wrapper.get('a[data-to="/login"]').text()).toContain('3s')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('invalid-link：說明連結無效並提供重新發送驗證信', () => {
    const wrapper = mountView(createState('invalid-link', '驗證連結無效或已過期，請重新發送驗證信'))

    expect(wrapper.text()).toContain('驗證連結無效')
    expect(wrapper.get('a[data-to="/resend-verification"]').text()).toContain('重新發送驗證信')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('rejected：顯示後端說明，不提供重新發送驗證信（重送也無法解決）', () => {
    const wrapper = mountView(createState('rejected', '此 Email 已完成註冊，請直接登入'))

    expect(wrapper.text()).toContain('無法完成註冊')
    expect(wrapper.text()).toContain('此 Email 已完成註冊，請直接登入')
    expect(wrapper.find('a[data-to="/resend-verification"]').exists()).toBe(false)
    expect(wrapper.find('a[data-to="/login"]').exists()).toBe(true)
  })

  it('密碼與確認欄位寫回 flow；確認驗證以最新密碼比對，送出傳入實際表單', async () => {
    const state = createState()
    const wrapper = mountView(state)
    await wrapper.get('#complete-password').setValue('Secret123')
    await wrapper.get('#complete-confirm-password').setValue('Secret123')
    expect(state.form).toEqual({ password: 'Secret123', confirmPassword: 'Secret123' })
    const form = wrapper.getComponent(ElFormStub)
    const rules = form.props('rules') as {
      confirmPassword: {
        validator: (rule: unknown, value: string, callback: (error?: Error) => void) => void
      }[]
    }
    const callback = vi.fn<(error?: Error) => void>()
    rules.confirmPassword[0]!.validator({}, 'Secret123', callback)
    expect(callback).toHaveBeenLastCalledWith()
    await wrapper.get('#complete-password').setValue('Changed123')
    rules.confirmPassword[0]!.validator({}, 'Secret123', callback)
    expect(callback).toHaveBeenLastCalledWith(
      expect.objectContaining({ message: '兩次輸入的密碼不一致！' }),
    )
    await wrapper.get('form').trigger('submit')
    expect(mocks.submit).toHaveBeenCalledWith(
      expect.objectContaining({ validate: expect.any(Function) }),
    )
    wrapper.unmount()
  })
})
