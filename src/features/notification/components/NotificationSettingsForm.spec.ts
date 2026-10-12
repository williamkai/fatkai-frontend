import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UsePushNotificationsReturn } from '../composables/usePushNotifications'
import NotificationSettingsForm from './NotificationSettingsForm.vue'

const mocks = vi.hoisted(() => ({
  usePushNotifications: vi.fn(),
  enable: vi.fn(),
  disable: vi.fn(),
}))
vi.mock('../composables/usePushNotifications', () => ({
  usePushNotifications: mocks.usePushNotifications,
}))
function createState(): UsePushNotificationsReturn {
  return {
    isSupported: ref(true),
    isSubscribed: ref(false),
    isLoading: ref(false),
    permission: ref('default'),
    enable: mocks.enable,
    disable: mocks.disable,
  }
}
function mountForm(state: UsePushNotificationsReturn) {
  mocks.usePushNotifications.mockReturnValue(state)
  return mount(NotificationSettingsForm, {
    global: {
      stubs: {
        ElSwitch: {
          name: 'ElSwitch',
          props: ['modelValue', 'loading', 'disabled'],
          template: '<button />',
        },
      },
    },
  })
}
describe('NotificationSettingsForm', () => {
  beforeEach(() => vi.clearAllMocks())
  it('不支援推播時顯示提示並隱藏開關', () => {
    const state = createState()
    state.isSupported.value = false
    const wrapper = mountForm(state)
    expect(wrapper.text()).toContain('不支援推播通知')
    expect(wrapper.findComponent({ name: 'ElSwitch' }).exists()).toBe(false)
  })
  it('開關委派 enable/disable 並提供可及名稱', () => {
    const wrapper = mountForm(createState())
    const toggle = wrapper.getComponent({ name: 'ElSwitch' })
    expect(toggle.attributes('aria-label')).toBe('聊天室推播通知開關')
    toggle.vm.$emit('update:modelValue', true)
    toggle.vm.$emit('update:modelValue', false)
    expect(mocks.enable).toHaveBeenCalledOnce()
    expect(mocks.disable).toHaveBeenCalledOnce()
  })
  it.each(['loading', 'denied'])('%s 時停用開關且保留狀態', (reason) => {
    const state = createState()
    state.isSubscribed.value = true
    state.isLoading.value = reason === 'loading'
    state.permission.value = reason === 'denied' ? 'denied' : 'granted'
    const wrapper = mountForm(state)
    expect(wrapper.getComponent({ name: 'ElSwitch' }).props('disabled')).toBe(true)
    expect(wrapper.getComponent({ name: 'ElSwitch' }).props('modelValue')).toBe(true)
    if (reason === 'denied') expect(wrapper.text()).toContain('通知權限已被封鎖')
  })
})
