import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import GlobalSyncButton from './GlobalSyncButton.vue'

const state = vi.hoisted(() => ({
  isPwa: true,
  isLoggedIn: true,
  isServerAvailable: true,
  syncNow: vi.fn(),
}))

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: ref(state.isPwa) }),
}))
vi.mock('@/core/device/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: ref(true) }),
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ isLoggedIn: state.isLoggedIn }),
}))
vi.mock('@/stores/serverAvailability', () => ({
  useServerAvailabilityStore: () => ({ isServerAvailable: state.isServerAvailable }),
}))
vi.mock('../composables/useGlobalSync', () => ({
  useGlobalSync: () => ({ isSyncing: ref(false), syncNow: state.syncNow }),
}))

describe('GlobalSyncButton', () => {
  beforeEach(() => {
    state.isPwa = true
    state.isLoggedIn = true
    state.isServerAvailable = true
    state.syncNow.mockReset()
  })

  it('PWA 且已登入：顯示，點擊呼叫 syncNow', async () => {
    const wrapper = mount(GlobalSyncButton)
    const btn = wrapper.find('[data-test="sync-now-all"]')
    expect(btn.exists()).toBe(true)
    await btn.trigger('click')
    expect(state.syncNow).toHaveBeenCalledTimes(1)
  })

  it('非 PWA 或未登入：不顯示', () => {
    state.isPwa = false
    expect(mount(GlobalSyncButton).find('[data-test="sync-now-all"]').exists()).toBe(false)
    state.isPwa = true
    state.isLoggedIn = false
    expect(mount(GlobalSyncButton).find('[data-test="sync-now-all"]').exists()).toBe(false)
  })

  it('連不上伺服器：按鈕停用', () => {
    state.isServerAvailable = false
    const btn = mount(GlobalSyncButton).find('[data-test="sync-now-all"]')
    expect(btn.attributes('disabled')).toBeDefined()
  })
})
