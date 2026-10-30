import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils'
import { ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseCoachingJoinReturn } from '../composables/useCoachingJoin'
import CoachingJoinView from './CoachingJoinView.vue'

const mocks = vi.hoisted(() => ({
  useJoin: vi.fn(),
  consume: vi.fn(),
  fetch: vi.fn(),
  accept: vi.fn(),
  push: vi.fn(),
  auth: { isLoggedIn: true },
}))
vi.mock('../composables/useCoachingJoin', () => ({ useCoachingJoin: mocks.useJoin }))
vi.mock('@/core/utils/joinToken', () => ({ consumeJoinToken: mocks.consume }))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => mocks.auth }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }))
let state: UseCoachingJoinReturn
const stubs = {
  BaseLoading: { props: ['active'], template: '<div />' },
  BasePageHeader: true,
  BaseEmptyState: {
    props: ['title', 'description', 'actionLabel'],
    template:
      '<section><p>{{ title }}</p><p>{{ description }}</p><button v-if="actionLabel" @click="$emit(\'action\')">{{ actionLabel }}</button></section>',
  },
  BaseCard: { template: '<section><slot /></section>' },
  ElButton: {
    props: ['disabled', 'loading'],
    template: '<button :disabled="disabled"><slot /></button>',
  },
  ElCheckbox: {
    props: ['modelValue'],
    template:
      '<label><input type="checkbox" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)" /><slot /></label>',
  },
}
function mountView(): VueWrapper {
  return mount(CoachingJoinView, { global: { stubs } })
}
enableAutoUnmount(afterEach)

describe('CoachingJoinView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.auth.isLoggedIn = true
    mocks.consume.mockReturnValue('invitation-token')
    state = {
      preview: ref(null),
      accepted: ref(null),
      isLoading: ref(false),
      isAccepting: ref(false),
      notFound: ref(false),
      isOwnInvitation: ref(false),
      loadFailed: ref(false),
      fetchPreview: mocks.fetch,
      accept: mocks.accept,
    }
    mocks.useJoin.mockReturnValue(state)
  })

  it('訪客先登入，token 交給 composable，登入前不查詢預覽', async () => {
    mocks.auth.isLoggedIn = false
    const wrapper = mountView()
    expect(mocks.consume).toHaveBeenCalledTimes(1)
    expect(mocks.useJoin).toHaveBeenCalledWith('invitation-token')
    expect(mocks.fetch).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('請先登入或註冊')
    await wrapper.get('[data-test="join-login"]').trigger('click')
    expect(mocks.push).toHaveBeenCalledWith('/login')
  })

  it.each(['missing-token', 'not-found'] as const)('無效邀請顯示重新索取說明：%s', (scenario) => {
    if (scenario === 'missing-token') mocks.consume.mockReturnValue(null)
    else state.notFound.value = true
    const wrapper = mountView()
    expect(wrapper.text()).toContain('邀請連結無效')
    expect(wrapper.find('[data-test="join-accept"]').exists()).toBe(false)
  })

  it('自己的邀請可回教練首頁；暫時錯誤有重試入口，載入期間不顯示錯誤卡', async () => {
    state.isOwnInvitation.value = true
    const wrapper = mountView()
    expect(wrapper.text()).toContain('這是你自己發出的邀請')
    await wrapper.getComponent(stubs.BaseEmptyState).get('button').trigger('click')
    expect(mocks.push).toHaveBeenCalledWith('/coaching')
    state.isOwnInvitation.value = false
    state.loadFailed.value = true
    state.isLoading.value = true
    await wrapper.vm.$nextTick()
    expect(wrapper.getComponent(stubs.BaseLoading).props('active')).toBe(true)
    expect(wrapper.text()).not.toContain('載入失敗')
    state.isLoading.value = false
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('載入失敗')
    await wrapper.getComponent(stubs.BaseEmptyState).get('button').trigger('click')
    expect(mocks.fetch).toHaveBeenCalledTimes(2)
  })

  it('顯示同意條款，勾選才可接受；顯示送出狀態，成功後提供兩個目的地', async () => {
    state.preview.value = {
      coach: { nickname: '教練王', user_uuid: 'coach' },
      consent_version: 2,
      consent_items: ['可查看歷史訓練', '可安排課表'],
      expires_at: '',
    }
    const wrapper = mountView()
    expect(mocks.fetch).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('教練王 邀請你成為學員')
    expect(wrapper.findAll('li').map((item) => item.text())).toEqual([
      '可查看歷史訓練',
      '可安排課表',
    ])
    expect(wrapper.get('[data-test="join-accept"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-test="join-accept"]').trigger('click')
    expect(mocks.accept).not.toHaveBeenCalled()
    await wrapper.get('input[type="checkbox"]').setValue(true)
    await wrapper.get('[data-test="join-accept"]').trigger('click')
    expect(mocks.accept).toHaveBeenCalledTimes(1)
    state.isAccepting.value = true
    await wrapper.vm.$nextTick()
    expect(
      wrapper.get('[data-test="join-accept"]').getComponent(stubs.ElButton).props('loading'),
    ).toBe(true)
    state.accepted.value = {
      id: 3,
      my_role: 'trainee',
      counterpart: { nickname: '教練王', user_uuid: 'coach' },
      is_active: true,
      created_at: '',
      ended_at: null,
      consent_version: 2,
      consent_items: [],
    }
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('已成為 教練王 的學員')
    expect(wrapper.find('[data-test="join-accept"]').exists()).toBe(false)
    await wrapper.get('[data-test="join-workout"]').trigger('click')
    await wrapper.get('[data-test="join-coaching"]').trigger('click')
    expect(mocks.push.mock.calls).toEqual([['/workout-log'], ['/coaching']])
  })

  it('教練未設定暱稱時仍有可讀邀請說明', () => {
    state.preview.value = {
      coach: { nickname: null, user_uuid: 'coach' },
      consent_version: 1,
      consent_items: [],
      expires_at: '',
    }
    expect(mountView().text()).toContain('這位教練 邀請你成為學員')
  })
})
