import { createPinia, setActivePinia, type Pinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createApp } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import { useSyncSettingsStore } from './syncSettings'

const STORAGE_KEY = 'syncSettings'

describe('useSyncSettingsStore', () => {
  let pinia: Pinia

  beforeEach(() => {
    localStorage.clear()
    pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(pinia)
    setActivePinia(pinia)
  })

  it('身體數據模組預設開啟同步', () => {
    const store = useSyncSettingsStore(pinia)

    expect(store.isSyncEnabled(SystemModuleCode.BODY_METRIC)).toBe(true)
  })

  it('未設定過的模組預設視為開啟', () => {
    const store = useSyncSettingsStore(pinia)

    expect(store.isSyncEnabled(SystemModuleCode.NOTE)).toBe(true)
  })

  it('財務模組預設關閉同步（Local-Only 優先，需使用者主動選擇才開啟）', () => {
    const store = useSyncSettingsStore(pinia)

    expect(store.isSyncEnabled(SystemModuleCode.FINANCE)).toBe(false)
  })

  it('setSyncEnabled 可關閉指定模組同步，不影響其他模組', () => {
    const store = useSyncSettingsStore(pinia)

    store.setSyncEnabled(SystemModuleCode.BODY_METRIC, false)

    expect(store.isSyncEnabled(SystemModuleCode.BODY_METRIC)).toBe(false)
    expect(store.isSyncEnabled(SystemModuleCode.NOTE)).toBe(true)
  })

  it('只 persist enabledModules 並可在新 Pinia hydrate', async () => {
    const store = useSyncSettingsStore(pinia)
    store.setSyncEnabled(SystemModuleCode.BODY_METRIC, false)
    store.$persist()

    const persisted = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as unknown
    expect(persisted).toEqual({
      enabledModules: {
        [SystemModuleCode.BODY_METRIC]: false,
        [SystemModuleCode.FINANCE]: false,
      },
    })

    const nextPinia = createPinia()
    nextPinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(nextPinia)
    const hydrated = useSyncSettingsStore(nextPinia)

    expect(hydrated.isSyncEnabled(SystemModuleCode.BODY_METRIC)).toBe(false)
  })
})
