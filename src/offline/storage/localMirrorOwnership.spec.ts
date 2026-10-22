import 'fake-indexeddb/auto'

import { createPinia, setActivePinia, type Pinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createApp } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import { useLocalMirrorPreferenceStore } from '@/stores/localMirrorPreference'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import { offlineDb } from '@/offline/storage/db'
import {
  ensureLocalMirrorOwnership,
  summarizeUnsyncedLocalData,
} from '@/offline/storage/localMirrorOwnership'

async function seedUnsyncedFinanceAccount(): Promise<void> {
  // 財務 Local-Only：資料從未推送，只存在這台裝置
  await offlineDb.financeAccountMirror.put({
    clientUuid: 'fa-1',
    serverId: null,
    syncStatus: 'pending_create',
  } as never)
}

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
    await offlineDb.financeAccountMirror.clear()
    pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(pinia)
    setActivePinia(pinia)
  })

  it('擁有者標記為 null 但 Dexie 已有資料：視為未知擁有者，未同步資料需確認，取消則不動', async () => {
    await seedUnsyncedFinanceAccount()
    const confirmWipe = vi.fn(async () => false)

    const result = await ensureLocalMirrorOwnership('user-b', confirmWipe)

    expect(result).toBe('cancelled')
    expect(confirmWipe).toHaveBeenCalledWith({ total: 1 })
    expect(await offlineDb.financeAccountMirror.count()).toBe(1)
    expect(localStorage.getItem('william-local-mirror-owner')).toBeNull()
  })

  it('擁有者標記為 null 但 Dexie 有已同步資料：直接清空並改記新使用者', async () => {
    await seedOneRow()

    const result = await ensureLocalMirrorOwnership(
      'user-b',
      vi.fn(async () => false),
    )

    expect(result).toBe('ready')
    expect(await offlineDb.bodyMetricMirror.count()).toBe(0)
    expect(localStorage.getItem('william-local-mirror-owner')).toBe('user-b')
  })

  it('本機沒有任何登入紀錄且本機為空（第一次使用）：只記錄這次的使用者，不詢問', async () => {
    const confirmWipe = vi.fn(async () => false)

    expect(await ensureLocalMirrorOwnership('user-a', confirmWipe)).toBe('ready')

    expect(confirmWipe).not.toHaveBeenCalled()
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

  describe('換帳號且前一位有未同步資料時先確認（S8）', () => {
    it('summarizeUnsyncedLocalData 統計所有鏡像表中非 synced 的列（pending／conflict／blocked），synced 不算', async () => {
      await seedOneRow()
      await offlineDb.bodyMetricMirror.put({
        ...(await offlineDb.bodyMetricMirror.get('c-1'))!,
        clientUuid: 'c-pending',
        syncStatus: 'pending_update',
      })
      await offlineDb.bodyMetricMirror.put({
        ...(await offlineDb.bodyMetricMirror.get('c-1'))!,
        clientUuid: 'c-conflict',
        syncStatus: 'conflict',
      })
      await seedUnsyncedFinanceAccount()

      expect(await summarizeUnsyncedLocalData()).toEqual({ total: 3 })
    })

    it('沒有任何未同步資料時回報 0', async () => {
      await seedOneRow()

      expect(await summarizeUnsyncedLocalData()).toEqual({ total: 0 })
    })

    it('使用者確認後才清空並改記新使用者', async () => {
      await ensureLocalMirrorOwnership('user-a')
      await seedUnsyncedFinanceAccount()
      const confirmWipe = vi.fn(async () => true)

      const result = await ensureLocalMirrorOwnership('user-b', confirmWipe)

      expect(result).toBe('ready')
      expect(confirmWipe).toHaveBeenCalledWith({ total: 1 })
      expect(await offlineDb.financeAccountMirror.count()).toBe(0)
      expect(localStorage.getItem('william-local-mirror-owner')).toBe('user-b')
    })

    it('使用者取消：不清空本機資料、不重置同步偏好、擁有者維持前一位，回傳 cancelled', async () => {
      await ensureLocalMirrorOwnership('user-a')
      const syncSettings = useSyncSettingsStore(pinia)
      syncSettings.setSyncEnabled(SystemModuleCode.FINANCE, true)
      await seedUnsyncedFinanceAccount()
      await seedOneRow()
      const confirmWipe = vi.fn(async () => false)

      const result = await ensureLocalMirrorOwnership('user-b', confirmWipe)

      expect(result).toBe('cancelled')
      expect(await offlineDb.financeAccountMirror.count()).toBe(1)
      expect(await offlineDb.bodyMetricMirror.count()).toBe(1)
      expect(await offlineDb.syncMeta.count()).toBe(1)
      expect(localStorage.getItem('william-local-mirror-owner')).toBe('user-a')
      expect(syncSettings.isSyncEnabled(SystemModuleCode.FINANCE)).toBe(true)
    })

    it('前一位的資料全部已同步：不打擾使用者，直接清空', async () => {
      await ensureLocalMirrorOwnership('user-a')
      await seedOneRow()
      const confirmWipe = vi.fn(async () => false)

      const result = await ensureLocalMirrorOwnership('user-b', confirmWipe)

      expect(result).toBe('ready')
      expect(confirmWipe).not.toHaveBeenCalled()
      expect(await offlineDb.bodyMetricMirror.count()).toBe(0)
    })

    it('同一個使用者重新登入、或第一次使用（本機為空）：不詢問', async () => {
      const confirmWipe = vi.fn(async () => false)

      expect(await ensureLocalMirrorOwnership('user-a', confirmWipe)).toBe('ready')
      expect(await ensureLocalMirrorOwnership('user-a', confirmWipe)).toBe('ready')

      expect(confirmWipe).not.toHaveBeenCalled()
    })
  })
})
