import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import { useModuleSyncMode, type UseModuleSyncModeReturn } from '@/offline/mode/useModuleSyncMode'

const mocks = vi.hoisted(() => ({
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  shouldUseLocalMirror: { value: false },
  // 預設 true：既有測試案例原本就是在模擬「PWA 裝置才有的 local_only_by_choice」情境，
  // 非 PWA 的強制 synced 行為另外用獨立測試涵蓋（見下方）。
  isPwaStandalone: { value: true },
}))

vi.mock('@/offline/mode/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: mocks.shouldUseLocalMirror }),
}))
vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: mocks.isPwaStandalone }),
}))

interface Mounted {
  state: UseModuleSyncModeReturn
  unmount: () => void
}

function mountMode(moduleCode: SystemModuleCode): Mounted {
  let captured: UseModuleSyncModeReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useModuleSyncMode(moduleCode)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useModuleSyncMode did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

function loginWithModules(modules: SystemModuleCode[]): void {
  useAuthStore().loginSuccess({
    user: {
      id: 1,
      user_uuid: 'u-1',
      username: 'demo',
      role_name: 'user',
      nickname: null,
      gender: 'M',
      active_modules: modules,
    },
  } as never)
}

describe('useModuleSyncMode', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.shouldUseLocalMirror.value = false
    mocks.isPwaStandalone.value = true
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
    localStorage.clear()
    await flushPromises()
  })

  it('沒有模組權限：local_only_forced，isLocalOnly 為 true，強制讀本地', () => {
    loginWithModules([])
    const { state, unmount } = mountMode(SystemModuleCode.FINANCE)

    expect(state.hasModulePermission.value).toBe(false)
    expect(state.mode.value).toBe('local_only_forced')
    expect(state.isLocalOnly.value).toBe(true)
    expect(state.shouldReadLocalMirror.value).toBe(true)
    unmount()
  })

  it('有權限但同步開關關閉：local_only_by_choice，強制讀本地，不看全域偏好', () => {
    loginWithModules([SystemModuleCode.FINANCE])
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, false)
    mocks.shouldUseLocalMirror.value = false // 全域設定即使是 cloud，也不影響未同步模組
    const { state, unmount } = mountMode(SystemModuleCode.FINANCE)

    expect(state.hasModulePermission.value).toBe(true)
    expect(state.mode.value).toBe('local_only_by_choice')
    expect(state.isLocalOnly.value).toBe(true)
    expect(state.shouldReadLocalMirror.value).toBe(true)
    unmount()
  })

  it('有權限且同步開啟：synced，讀取來源改看全域裝置偏好', () => {
    loginWithModules([SystemModuleCode.BODY_METRIC])
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.BODY_METRIC, true)

    mocks.shouldUseLocalMirror.value = true
    const { state: withMirror, unmount: unmount1 } = mountMode(SystemModuleCode.BODY_METRIC)
    expect(withMirror.mode.value).toBe('synced')
    expect(withMirror.isLocalOnly.value).toBe(false)
    expect(withMirror.shouldReadLocalMirror.value).toBe(true)
    unmount1()

    mocks.shouldUseLocalMirror.value = false
    const { state: withCloud, unmount: unmount2 } = mountMode(SystemModuleCode.BODY_METRIC)
    expect(withCloud.mode.value).toBe('synced')
    expect(withCloud.shouldReadLocalMirror.value).toBe(false)
    unmount2()
  })

  it('已同步模組但伺服器連不上：PWA 裝置暫時也強制讀本機鏡像，避免寫入 fallback 後畫面看不到', () => {
    loginWithModules([SystemModuleCode.BODY_METRIC])
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.BODY_METRIC, true)
    mocks.shouldUseLocalMirror.value = false
    const { state, unmount } = mountMode(SystemModuleCode.BODY_METRIC)
    expect(state.mode.value).toBe('synced')
    expect(state.shouldReadLocalMirror.value).toBe(false)

    useServerAvailabilityStore().markServerUnavailable()
    expect(state.shouldReadLocalMirror.value).toBe(true)

    useServerAvailabilityStore().markServerAvailable()
    expect(state.shouldReadLocalMirror.value).toBe(false)
    unmount()
  })

  it('非 PWA standalone：伺服器連不上也不強制讀本機鏡像（本機鏡像本來就沒有背景同步寫入過）', () => {
    loginWithModules([SystemModuleCode.BODY_METRIC])
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.BODY_METRIC, true)
    mocks.isPwaStandalone.value = false
    mocks.shouldUseLocalMirror.value = false
    useServerAvailabilityStore().markServerUnavailable()
    const { state, unmount } = mountMode(SystemModuleCode.BODY_METRIC)

    expect(state.shouldReadLocalMirror.value).toBe(false)
    unmount()
  })

  it('非 PWA standalone：即使有權限且同步開關關閉，一律強制 synced，不看開關（本機儲存只有 PWA 才合理擁有）', () => {
    loginWithModules([SystemModuleCode.FINANCE])
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, false)
    mocks.isPwaStandalone.value = false
    const { state, unmount } = mountMode(SystemModuleCode.FINANCE)

    expect(state.hasModulePermission.value).toBe(true)
    expect(state.isSyncEnabled.value).toBe(false)
    expect(state.mode.value).toBe('synced')
    expect(state.isLocalOnly.value).toBe(false)
    unmount()
  })

  it('非 PWA standalone：沒有模組權限仍是 local_only_forced（PWA 判斷只在有權限時才生效）', () => {
    loginWithModules([])
    mocks.isPwaStandalone.value = false
    const { state, unmount } = mountMode(SystemModuleCode.FINANCE)

    expect(state.mode.value).toBe('local_only_forced')
    expect(state.isLocalOnly.value).toBe(true)
    unmount()
  })

  it('setSyncEnabled 委派給 syncSettingsStore，跟著改變 mode', () => {
    loginWithModules([SystemModuleCode.DIET_LOG])
    const { state, unmount } = mountMode(SystemModuleCode.DIET_LOG)

    expect(state.isSyncEnabled.value).toBe(false) // 預設值（同步偏好精靈跑完前一律關閉）
    expect(state.mode.value).toBe('local_only_by_choice')
    state.setSyncEnabled(true)
    expect(state.isSyncEnabled.value).toBe(true)
    expect(state.mode.value).toBe('synced')
    unmount()
  })
})
