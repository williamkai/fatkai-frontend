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

  it('體態／飲食／健身／記帳理財模組預設關閉同步，要等使用者在同步偏好精靈裡選過才開', () => {
    const store = useSyncSettingsStore(pinia)

    expect(store.isSyncEnabled(SystemModuleCode.BODY_METRIC)).toBe(false)
    expect(store.isSyncEnabled(SystemModuleCode.DIET_LOG)).toBe(false)
    expect(store.isSyncEnabled(SystemModuleCode.WORKOUT_LOG)).toBe(false)
    expect(store.isSyncEnabled(SystemModuleCode.FINANCE)).toBe(false)
  })

  it('食物庫／動作庫是公開目錄快取，不受精靈詢問，預設開啟同步', () => {
    const store = useSyncSettingsStore(pinia)

    expect(store.isSyncEnabled(SystemModuleCode.FOOD_LIB)).toBe(true)
    expect(store.isSyncEnabled(SystemModuleCode.EXERCISE_LIB)).toBe(true)
  })

  it('未設定過的其他模組預設視為開啟', () => {
    const store = useSyncSettingsStore(pinia)

    expect(store.isSyncEnabled(SystemModuleCode.NOTE)).toBe(true)
  })

  it('setSyncEnabled 可開啟指定模組同步，不影響其他模組', () => {
    const store = useSyncSettingsStore(pinia)

    store.setSyncEnabled(SystemModuleCode.BODY_METRIC, true)

    expect(store.isSyncEnabled(SystemModuleCode.BODY_METRIC)).toBe(true)
    expect(store.isSyncEnabled(SystemModuleCode.DIET_LOG)).toBe(false)
  })

  it('resetToDefaults 可把已變更的設定還原成初始預設值', () => {
    const store = useSyncSettingsStore(pinia)
    store.setSyncEnabled(SystemModuleCode.BODY_METRIC, true)

    store.resetToDefaults()

    expect(store.isSyncEnabled(SystemModuleCode.BODY_METRIC)).toBe(false)
    expect(store.isSyncEnabled(SystemModuleCode.FOOD_LIB)).toBe(true)
  })

  it('CAT-SW 回歸：persist 舊值為 false 的食物庫／動作庫，hydrate 後仍強制回傳 true', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        enabledModules: {
          [SystemModuleCode.FOOD_LIB]: false,
          [SystemModuleCode.EXERCISE_LIB]: false,
          [SystemModuleCode.BODY_METRIC]: true,
        },
      }),
    )
    const store = useSyncSettingsStore(pinia)

    expect(store.isSyncEnabled(SystemModuleCode.FOOD_LIB)).toBe(true)
    expect(store.isSyncEnabled(SystemModuleCode.EXERCISE_LIB)).toBe(true)
    expect(store.isSyncEnabled(SystemModuleCode.BODY_METRIC)).toBe(true)
  })

  it('CAT-SW：setSyncEnabled 不得把食物庫／動作庫關閉', () => {
    const store = useSyncSettingsStore(pinia)

    store.setSyncEnabled(SystemModuleCode.FOOD_LIB, false)
    store.setSyncEnabled(SystemModuleCode.EXERCISE_LIB, false)

    expect(store.isSyncEnabled(SystemModuleCode.FOOD_LIB)).toBe(true)
    expect(store.isSyncEnabled(SystemModuleCode.EXERCISE_LIB)).toBe(true)
    expect(store.enabledModules[SystemModuleCode.FOOD_LIB]).toBe(true)
  })

  it('只 persist enabledModules 並可在新 Pinia hydrate', async () => {
    const store = useSyncSettingsStore(pinia)
    store.setSyncEnabled(SystemModuleCode.BODY_METRIC, true)
    store.$persist()

    const persisted = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as unknown
    expect(persisted).toEqual({
      enabledModules: {
        [SystemModuleCode.BODY_METRIC]: true,
        [SystemModuleCode.DIET_LOG]: false,
        [SystemModuleCode.WORKOUT_LOG]: false,
        [SystemModuleCode.FINANCE]: false,
        [SystemModuleCode.FOOD_LIB]: true,
        [SystemModuleCode.EXERCISE_LIB]: true,
      },
    })

    const nextPinia = createPinia()
    nextPinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(nextPinia)
    const hydrated = useSyncSettingsStore(nextPinia)

    expect(hydrated.isSyncEnabled(SystemModuleCode.BODY_METRIC)).toBe(true)
  })
})
