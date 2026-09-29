import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/stores/auth'
import { useCrossTabIdentityGuard } from './useCrossTabIdentityGuard'

const AUTH_KEY = 'william-auth-store'

function authValue(userUuid: string | null): string {
  return JSON.stringify({ user: userUuid ? { user_uuid: userUuid } : null })
}

function dispatchStorage(key: string | null, newValue: string | null): void {
  window.dispatchEvent(new StorageEvent('storage', { key, newValue }))
}

function mountGuard(reload: () => void): ReturnType<typeof mount> {
  return mount(
    defineComponent({
      setup() {
        useCrossTabIdentityGuard(reload)
        return () => h('div')
      },
    }),
  )
}

describe('useCrossTabIdentityGuard', () => {
  const reload = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'user-a',
        username: 'a',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [],
      },
    } as never)
  })

  it('另一個分頁把登入身分換成不同使用者：本分頁重新載入，避免以新身分的 Cookie 操作舊畫面', () => {
    const wrapper = mountGuard(reload)

    dispatchStorage(AUTH_KEY, authValue('user-b'))

    expect(reload).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('另一個分頁登出（user 變成 null）：本分頁重新載入回到登入流程', () => {
    const wrapper = mountGuard(reload)

    dispatchStorage(AUTH_KEY, authValue(null))

    expect(reload).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('同一位使用者的更新（例如換證續期、個資更新）不重新載入', () => {
    const wrapper = mountGuard(reload)

    dispatchStorage(AUTH_KEY, authValue('user-a'))

    expect(reload).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('無關的 storage key 或無法解析的內容不處理', () => {
    const wrapper = mountGuard(reload)

    dispatchStorage('other-key', authValue('user-b'))
    dispatchStorage(AUTH_KEY, '{not json')
    dispatchStorage(AUTH_KEY, null)

    expect(reload).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('本分頁尚未登入時不動作；卸載後不再監聽', () => {
    useAuthStore().logout()
    const guest = mountGuard(reload)
    dispatchStorage(AUTH_KEY, authValue('user-b'))
    expect(reload).not.toHaveBeenCalled()
    guest.unmount()

    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'user-a',
        username: 'a',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [],
      },
    } as never)
    const wrapper = mountGuard(reload)
    wrapper.unmount()
    dispatchStorage(AUTH_KEY, authValue('user-b'))
    expect(reload).not.toHaveBeenCalled()
  })
})
