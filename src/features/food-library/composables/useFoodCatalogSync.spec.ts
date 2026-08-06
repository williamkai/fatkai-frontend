import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { SystemModuleCode } from '@/core/types'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { FoodCatalogMirrorRecord } from '../offline/types'
import { useFoodCatalogSync, type UseFoodCatalogSyncReturn } from './useFoodCatalogSync'

const mocks = vi.hoisted(() => ({
  createOfflineFood: vi.fn(),
  listCatalog: vi.fn(),
  searchCatalog: vi.fn(),
  pushAllPendingFood: vi.fn(),
  syncFromServer: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

let isOnlineRef: Ref<boolean> = ref(true)
let isPwaStandaloneRef: Ref<boolean> = ref(true)

vi.mock('../offline/mirrorRepository', () => ({
  createOfflineFood: mocks.createOfflineFood,
  listCatalog: mocks.listCatalog,
  searchCatalog: mocks.searchCatalog,
}))

vi.mock('../offline/pushQueue', () => ({
  pushAllPendingFood: mocks.pushAllPendingFood,
}))

vi.mock('../offline/pullSync', () => ({
  syncFromServer: mocks.syncFromServer,
}))

vi.mock('@/core/offline/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: isOnlineRef }),
}))

vi.mock('@/core/offline/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: isPwaStandaloneRef }),
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

function foodRecord(overrides: Partial<FoodCatalogMirrorRecord> = {}): FoodCatalogMirrorRecord {
  return {
    clientUuid: 'food-1',
    serverId: 20,
    name: '雞胸肉',
    brand: null,
    description: null,
    servingAmount: 100,
    servingUnit: 'g',
    totalServings: 1,
    calories: 165,
    protein: 31,
    fat: 3.6,
    carbohydrates: 0,
    saturatedFat: null,
    transFat: null,
    sugar: null,
    fiber: null,
    sodium: 74,
    isPublic: true,
    creatorId: null,
    parentId: null,
    imageUrl: null,
    syncStatus: 'synced',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

interface MountedSync {
  state: UseFoodCatalogSyncReturn
  unmount: () => void
}

function mountSync(): MountedSync {
  let captured: UseFoodCatalogSyncReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFoodCatalogSync()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useFoodCatalogSync did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useFoodCatalogSync', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isOnlineRef = ref(true)
    isPwaStandaloneRef = ref(true)

    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
    localStorage.clear()

    mocks.listCatalog.mockResolvedValue([foodRecord()])
    mocks.searchCatalog.mockResolvedValue([foodRecord({ clientUuid: 'food-2', name: '地瓜' })])
    mocks.createOfflineFood.mockResolvedValue(
      foodRecord({ clientUuid: 'food-new', serverId: null }),
    )
    mocks.pushAllPendingFood.mockResolvedValue(undefined)
    mocks.syncFromServer.mockResolvedValue(undefined)
  })

  it('searchOffline／listOffline 直接委派本地目錄快取查詢，不打 API', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()

    const all = await state.listOffline()
    const searched = await state.searchOffline('地瓜')

    expect(all).toEqual([foodRecord()])
    expect(searched.map((r) => r.clientUuid)).toEqual(['food-2'])
    expect(mocks.listCatalog).toHaveBeenCalled()
    expect(mocks.searchCatalog).toHaveBeenCalledWith('地瓜')
    unmount()
  })

  it('createOffline 委派 createOfflineFood', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()

    const created = await state.createOffline({
      name: '自製便當',
      brand: null,
      description: null,
      servingAmount: 1,
      servingUnit: '份',
      totalServings: 1,
      calories: 600,
      protein: 30,
      fat: 20,
      carbohydrates: 70,
      saturatedFat: null,
      transFat: null,
      sugar: null,
      fiber: null,
      sodium: null,
    })

    expect(created.clientUuid).toBe('food-new')
    expect(mocks.createOfflineFood).toHaveBeenCalledWith(
      expect.objectContaining({ name: '自製便當' }),
    )
    unmount()
  })

  it('mount 時已連線且開啟同步：不會自動觸發 syncNow（背景同步統一由 syncOrchestrator 負責）', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()

    expect(mocks.pushAllPendingFood).not.toHaveBeenCalled()
    expect(mocks.syncFromServer).not.toHaveBeenCalled()

    await state.syncNow()

    expect(mocks.pushAllPendingFood).toHaveBeenCalledTimes(1)
    expect(mocks.syncFromServer).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('離線時 syncNow 為 no-op', async () => {
    isOnlineRef.value = false
    const { state, unmount } = mountSync()
    await flushPromises()
    mocks.pushAllPendingFood.mockClear()

    await state.syncNow()

    expect(mocks.pushAllPendingFood).not.toHaveBeenCalled()
    unmount()
  })

  it('關閉該模組同步開關時 syncNow 為 no-op', async () => {
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FOOD_LIB, false)
    const { state, unmount } = mountSync()
    await flushPromises()
    mocks.pushAllPendingFood.mockClear()

    await state.syncNow()

    expect(mocks.pushAllPendingFood).not.toHaveBeenCalled()
    unmount()
  })

  it('非 PWA standalone（一般瀏覽器分頁）時 syncNow 為 no-op，避免寫入本地 Dexie', async () => {
    isPwaStandaloneRef.value = false
    const { state, unmount } = mountSync()
    await flushPromises()
    mocks.pushAllPendingFood.mockClear()

    expect(state.shouldUseOnlinePath.value).toBe(false)
    await state.syncNow()

    expect(mocks.pushAllPendingFood).not.toHaveBeenCalled()
    expect(mocks.syncFromServer).not.toHaveBeenCalled()
    unmount()
  })

  it('pull sync 失敗（非斷線）時顯示錯誤但不拋出', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    mocks.showComposableApiErrorToast.mockClear()
    const error = new AppError({ message: '同步失敗', code: 'UNKNOWN', status: 500, handled: true })
    mocks.syncFromServer.mockRejectedValueOnce(error)

    await expect(state.syncNow()).resolves.toBeUndefined()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      error,
      '食物庫同步失敗，請稍後再試',
    )
    unmount()
  })

  it('pull sync 斷線失敗（status 0）時不重複顯示錯誤', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    mocks.showComposableApiErrorToast.mockClear()
    const error = new AppError({
      message: '無法連線到伺服器',
      code: 'UNKNOWN',
      status: 0,
      handled: true,
    })
    mocks.syncFromServer.mockRejectedValueOnce(error)

    await state.syncNow()

    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('isOnline 由 false 轉 true 時不會自動觸發同步（背景同步統一由 syncOrchestrator 負責）', async () => {
    isOnlineRef.value = false
    const { state, unmount } = mountSync()
    await flushPromises()
    mocks.pushAllPendingFood.mockClear()

    isOnlineRef.value = true
    await flushPromises()

    expect(mocks.pushAllPendingFood).not.toHaveBeenCalled()

    await state.syncNow()
    expect(mocks.pushAllPendingFood).toHaveBeenCalledTimes(1)
    unmount()
  })
})
