import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useFinanceAccessMode, type UseFinanceAccessModeReturn } from './useFinanceAccessMode'

vi.mock('@/core/offline/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: { value: false } }),
}))

function mountMode(): UseFinanceAccessModeReturn {
  let captured: UseFinanceAccessModeReturn | null = null
  mount(
    defineComponent({
      setup() {
        captured = useFinanceAccessMode()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useFinanceAccessMode did not initialize')
  return captured
}

describe('useFinanceAccessMode（useModuleSyncMode(FINANCE) 的薄封裝）', () => {
  beforeEach(() => {
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
    localStorage.clear()
  })

  it('沒有 FINANCE 權限時為 local_only_forced', () => {
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [],
      },
    } as never)

    const state = mountMode()

    expect(state.hasModulePermission.value).toBe(false)
    expect(state.mode.value).toBe('local_only_forced')
    expect(state.isLocalOnly.value).toBe(true)
    // 未同步一律強制走本地，跟全域裝置讀取偏好無關
    expect(state.shouldReadLocalMirror.value).toBe(true)
  })

  it('有權限且開啟同步時為 synced，setSyncEnabled 可切換', () => {
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [SystemModuleCode.FINANCE],
      },
    } as never)
    const state = mountMode()
    state.setSyncEnabled(true)

    expect(state.mode.value).toBe('synced')
    expect(state.isLocalOnly.value).toBe(false)
    // 已同步時改看全域裝置讀取偏好（這裡 mock 成 false，一般瀏覽器分頁維持讀 API）
    expect(state.shouldReadLocalMirror.value).toBe(false)

    state.setSyncEnabled(false)
    expect(state.mode.value).toBe('local_only_by_choice')
    expect(state.shouldReadLocalMirror.value).toBe(true)
  })
})
