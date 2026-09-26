import 'fake-indexeddb/auto'

import { createPinia, setActivePinia, type Pinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createApp } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import { useLocalMirrorPreferenceStore } from '@/stores/localMirrorPreference'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import { offlineDb } from '@/offline/storage/db'
import { ensureLocalMirrorOwnership } from '@/offline/storage/localMirrorOwnership'

async function seedOneRow(): Promise<void> {
  await offlineDb.syncMeta.put({ module: 'bodyMetric', lastSyncedAt: '2026-01-01T00:00:00Z' })
  await offlineDb.bodyMetricMirror.put({
    clientUuid: 'c-1',
    serverId: 1,
    recordDate: '2026-01-01',
    weight: 60,
    height: null,
    bodyFat: null,
    activityLevel: null,
    bmr: null,
    tdee: null,
    targetCalories: null,
    goalType: null,
    calorieOffset: null,
    syncStatus: 'synced',
  })
}

describe('ensureLocalMirrorOwnership', () => {
  let pinia: Pinia

  beforeEach(async () => {
    localStorage.clear()
    await offlineDb.syncMeta.clear()
    await offlineDb.bodyMetricMirror.clear()
    pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(pinia)
    setActivePinia(pinia)
  })

  it('本機沒有任何登入紀錄時（第一次使用）不清空，只記錄這次的使用者', async () => {
    await seedOneRow()

    await ensureLocalMirrorOwnership('user-a')

    expect(await offlineDb.bodyMetricMirror.count()).toBe(1)
    expect(localStorage.getItem('william-local-mirror-owner')).toBe('user-a')
  })

  it('同一個使用者重新登入不清空本機資料、不動同步偏好設定', async () => {
    await ensureLocalMirrorOwnership('user-a')
    const syncSettings = useSyncSettingsStore(pinia)
    const mirrorPreference = useLocalMirrorPreferenceStore(pinia)
    syncSettings.setSyncEnabled(SystemModuleCode.FINANCE, true)
    mirrorPreference.completeSyncPreferenceOnboarding()
    await seedOneRow()

    await ensureLocalMirrorOwnership('user-a')

    expect(await offlineDb.bodyMetricMirror.count()).toBe(1)
    expect(await offlineDb.syncMeta.count()).toBe(1)
    expect(syncSettings.isSyncEnabled(SystemModuleCode.FINANCE)).toBe(true)
    expect(mirrorPreference.hasCompletedSyncPreferenceOnboarding).toBe(true)
  })

  it('換成不同使用者登入時清空全部本機鏡像表、重置同步偏好設定，並改記新使用者', async () => {
    await ensureLocalMirrorOwnership('user-a')
    const syncSettings = useSyncSettingsStore(pinia)
    const mirrorPreference = useLocalMirrorPreferenceStore(pinia)
    syncSettings.setSyncEnabled(SystemModuleCode.FINANCE, true)
    mirrorPreference.setPreference('cloud')
    mirrorPreference.completeSyncPreferenceOnboarding()
    await seedOneRow()

    await ensureLocalMirrorOwnership('user-b')

    expect(await offlineDb.bodyMetricMirror.count()).toBe(0)
    expect(await offlineDb.syncMeta.count()).toBe(0)
    expect(localStorage.getItem('william-local-mirror-owner')).toBe('user-b')
    expect(syncSettings.isSyncEnabled(SystemModuleCode.FINANCE)).toBe(false)
    expect(mirrorPreference.preference).toBe('auto')
    expect(mirrorPreference.hasCompletedSyncPreferenceOnboarding).toBe(false)
  })
})
