import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useLocalMirrorPreferenceStore } from '@/stores/localMirrorPreference'
import {
  useLocalMirrorPreference,
  type UseLocalMirrorPreferenceReturn,
} from '@/offline/mode/useLocalMirrorPreference'

// 純物件（非真正的 Vue ref）：這裡只需要「mount 前設定初始值」，composable 內部的
// computed() 只在 mount 時讀一次 .value，不需要真正的響應性即可涵蓋這份測試的斷言。
const mocks = vi.hoisted(() => ({
  isPwaStandalone: { value: false },
}))

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: mocks.isPwaStandalone }),
}))

function mountUseLocalMirrorPreference(): UseLocalMirrorPreferenceReturn {
  let captured: UseLocalMirrorPreferenceReturn | null = null
  mount(
    defineComponent({
      setup() {
        captured = useLocalMirrorPreference()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useLocalMirrorPreference did not initialize')
  return captured
}

describe('useLocalMirrorPreference', () => {
  beforeEach(() => {
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
    mocks.isPwaStandalone.value = false
  })

  it('auto 且已安裝 PWA：shouldUseLocalMirror 為 true', () => {
    mocks.isPwaStandalone.value = true
    const state = mountUseLocalMirrorPreference()

    expect(state.preference.value).toBe('auto')
    expect(state.shouldUseLocalMirror.value).toBe(true)
  })

  it('auto 且非 PWA（一般瀏覽器分頁）：shouldUseLocalMirror 為 false', () => {
    mocks.isPwaStandalone.value = false
    const state = mountUseLocalMirrorPreference()

    expect(state.shouldUseLocalMirror.value).toBe(false)
  })

  it('手動 override 為 local：不論 PWA 偵測結果，恆為 true', () => {
    mocks.isPwaStandalone.value = false
    const state = mountUseLocalMirrorPreference()

    state.setPreference('local')

    expect(state.shouldUseLocalMirror.value).toBe(true)
  })

  it('手動 override 為 cloud：不論 PWA 偵測結果，恆為 false', () => {
    mocks.isPwaStandalone.value = true
    const state = mountUseLocalMirrorPreference()

    state.setPreference('cloud')

    expect(state.shouldUseLocalMirror.value).toBe(false)
  })

  it('preference 是可寫入的 computed，跟 store 保持同步', () => {
    const state = mountUseLocalMirrorPreference()
    const store = useLocalMirrorPreferenceStore()

    state.preference.value = 'local'

    expect(store.preference).toBe('local')
  })
})
