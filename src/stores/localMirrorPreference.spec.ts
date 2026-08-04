import { createPinia, setActivePinia, type Pinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createApp } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { useLocalMirrorPreferenceStore } from './localMirrorPreference'

const STORAGE_KEY = 'localMirrorPreference'

describe('useLocalMirrorPreferenceStore', () => {
  let pinia: Pinia

  beforeEach(() => {
    localStorage.clear()
    pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(pinia)
    setActivePinia(pinia)
  })

  it('預設為 auto', () => {
    const store = useLocalMirrorPreferenceStore(pinia)
    expect(store.preference).toBe('auto')
  })

  it('setPreference 可切換到 local／cloud', () => {
    const store = useLocalMirrorPreferenceStore(pinia)

    store.setPreference('local')
    expect(store.preference).toBe('local')

    store.setPreference('cloud')
    expect(store.preference).toBe('cloud')
  })

  it('只 persist preference 並可在新 Pinia hydrate', () => {
    const store = useLocalMirrorPreferenceStore(pinia)
    store.setPreference('cloud')
    store.$persist()

    const persisted = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as unknown
    expect(persisted).toEqual({ preference: 'cloud', hasCompletedSyncPreferenceOnboarding: false })

    const nextPinia = createPinia()
    nextPinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(nextPinia)
    const hydrated = useLocalMirrorPreferenceStore(nextPinia)

    expect(hydrated.preference).toBe('cloud')
  })

  it('resetToDefaults 可把 preference 與 onboarding 完成旗標都還原成初始值', () => {
    const store = useLocalMirrorPreferenceStore(pinia)
    store.setPreference('cloud')
    store.completeSyncPreferenceOnboarding()

    store.resetToDefaults()

    expect(store.preference).toBe('auto')
    expect(store.hasCompletedSyncPreferenceOnboarding).toBe(false)
  })

  it('hasCompletedSyncPreferenceOnboarding 預設為 false，completeSyncPreferenceOnboarding 可標記完成並持久化', () => {
    const store = useLocalMirrorPreferenceStore(pinia)
    expect(store.hasCompletedSyncPreferenceOnboarding).toBe(false)

    store.completeSyncPreferenceOnboarding()
    expect(store.hasCompletedSyncPreferenceOnboarding).toBe(true)
    store.$persist()

    const nextPinia = createPinia()
    nextPinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(nextPinia)
    const hydrated = useLocalMirrorPreferenceStore(nextPinia)

    expect(hydrated.hasCompletedSyncPreferenceOnboarding).toBe(true)
  })
})
