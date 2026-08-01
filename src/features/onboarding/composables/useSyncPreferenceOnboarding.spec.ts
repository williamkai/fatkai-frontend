import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import {
  useSyncPreferenceOnboarding,
  type UseSyncPreferenceOnboardingReturn,
} from './useSyncPreferenceOnboarding'

const mocks = vi.hoisted(() => ({
  push: vi.fn(() => Promise.resolve()),
  completeSyncPreferenceOnboarding: vi.fn(),
  useModuleSyncMode: vi.fn(),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock('@/stores/localMirrorPreference', () => ({
  useLocalMirrorPreferenceStore: () => ({
    completeSyncPreferenceOnboarding: mocks.completeSyncPreferenceOnboarding,
  }),
}))

vi.mock('@/core/offline/useModuleSyncMode', () => ({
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
  beforeEach(() => {
    vi.clearAllMocks()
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
    expect(finance?.label).toBe('財務記帳模組')
    expect(finance?.hasModulePermission.value).toBe(false)
  })

  it('finish：標記裝置已完成精靈並導向 home', () => {
    const { finish } = mountComposable()

    finish()

    expect(mocks.completeSyncPreferenceOnboarding).toHaveBeenCalledTimes(1)
    expect(mocks.push).toHaveBeenCalledWith({ name: 'home' })
  })
})
