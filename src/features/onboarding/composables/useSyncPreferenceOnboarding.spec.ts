import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  hasPendingShopCheckout,
  rememberPendingShopCheckout,
} from '@/core/utils/pendingShopCheckout'

import { SystemModuleCode } from '@/core/types'
import {
  useSyncPreferenceOnboarding,
  type UseSyncPreferenceOnboardingReturn,
} from './useSyncPreferenceOnboarding'

const mocks = vi.hoisted(() => ({
  push: vi.fn(() => Promise.resolve()),
  completeSyncPreferenceOnboarding: vi.fn(),
  useModuleSyncMode: vi.fn(),
  checkAndSyncAllModules: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock('@/stores/localMirrorPreference', () => ({
  useLocalMirrorPreferenceStore: () => ({
    completeSyncPreferenceOnboarding: mocks.completeSyncPreferenceOnboarding,
  }),
}))

vi.mock('@/offline/sync/syncOrchestrator', () => ({
  checkAndSyncAllModules: mocks.checkAndSyncAllModules,
}))

vi.mock('element-plus', () => ({
  ElMessage: { warning: mocks.warning },
}))

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: (code: SystemModuleCode) => mocks.useModuleSyncMode(code),
}))

function mountComposable(): UseSyncPreferenceOnboardingReturn {
  let captured: UseSyncPreferenceOnboardingReturn | null = null
  mount(
    defineComponent({
      setup() {
        captured = useSyncPreferenceOnboarding()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useSyncPreferenceOnboarding did not initialize')
  return captured
}

describe('useSyncPreferenceOnboarding', () => {
  afterEach((): void => {
    sessionStorage.clear()
  })
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.checkAndSyncAllModules.mockResolvedValue(undefined)
    mocks.useModuleSyncMode.mockImplementation((code: SystemModuleCode) => ({
      hasModulePermission: { value: code !== SystemModuleCode.FINANCE },
      isSyncEnabled: { value: false },
      setSyncEnabled: vi.fn(),
    }))
  })

  it('只詢問 4 個模組：體態、飲食、健身、財務，順序固定', () => {
    const { modules } = mountComposable()

    expect(modules.map((m) => m.code)).toEqual([
      SystemModuleCode.BODY_METRIC,
      SystemModuleCode.DIET_LOG,
      SystemModuleCode.WORKOUT_LOG,
      SystemModuleCode.FINANCE,
    ])
  })

  it('每個模組帶對應的中文名稱與 useModuleSyncMode 狀態', () => {
    const { modules } = mountComposable()

    const finance = modules.find((m) => m.code === SystemModuleCode.FINANCE)
    expect(finance?.label).toBe('記帳理財模組')
    expect(finance?.hasModulePermission.value).toBe(false)
  })

  it('finish：標記裝置已完成精靈並導向 home', () => {
    const { finish } = mountComposable()

    finish()

    expect(mocks.completeSyncPreferenceOnboarding).toHaveBeenCalledTimes(1)
    expect(mocks.push).toHaveBeenCalledWith({ name: 'home' })
  })

  it('同步偏好完成後返回待結帳並消費旗標', (): void => {
    rememberPendingShopCheckout()
    mountComposable().finish()
    expect(mocks.completeSyncPreferenceOnboarding).toHaveBeenCalledOnce()
    expect(mocks.push).toHaveBeenCalledWith({ path: '/shop/checkout' })
    expect(hasPendingShopCheckout()).toBe(false)
  })

  it('切換開關只改畫面上的草稿值，不會立刻寫回 store（避免使用者還沒按完成就先觸發同步）', () => {
    const { modules } = mountComposable()
    const bodyMetric = modules[0]!
    const commitSyncEnabled = mocks.useModuleSyncMode.mock.results[0]?.value.setSyncEnabled

    bodyMetric.setSyncEnabled(true)

    expect(bodyMetric.isSyncEnabled.value).toBe(true)
    expect(commitSyncEnabled).not.toHaveBeenCalled()
  })

  it('finish 會把每個模組當下的草稿值一次寫回 store', () => {
    const { modules, finish } = mountComposable()
    modules[0]!.setSyncEnabled(true) // BODY_METRIC
    modules[3]!.setSyncEnabled(true) // FINANCE，其餘保持初始草稿值 false

    finish()

    const results = mocks.useModuleSyncMode.mock.results
    expect(results[0]?.value.setSyncEnabled).toHaveBeenCalledWith(true)
    expect(results[1]?.value.setSyncEnabled).toHaveBeenCalledWith(false)
    expect(results[2]?.value.setSyncEnabled).toHaveBeenCalledWith(false)
    expect(results[3]?.value.setSyncEnabled).toHaveBeenCalledWith(true)
  })

  it('完成設定後的初次同步檢查失敗時提示使用者（會自動重試，也可手動同步），仍導向 home', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mocks.checkAndSyncAllModules.mockRejectedValueOnce(new Error('sync status unavailable'))
    const { finish } = mountComposable()

    finish()
    await Promise.resolve()
    await Promise.resolve()

    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('初次同步'))
    expect(warnSpy).toHaveBeenCalled()
    expect(mocks.push).toHaveBeenCalledWith({ name: 'home' })
    warnSpy.mockRestore()
  })

  it('初次同步檢查成功時不提示', async () => {
    mocks.checkAndSyncAllModules.mockResolvedValueOnce(undefined)
    const { finish } = mountComposable()

    finish()
    await Promise.resolve()
    await Promise.resolve()

    expect(mocks.warning).not.toHaveBeenCalled()
  })
})
