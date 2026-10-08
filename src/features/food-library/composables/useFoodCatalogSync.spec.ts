import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { offlineDb } from '@/offline/storage/db'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { FoodCatalogMirrorRecord } from '../offline/types'
import { useFoodCatalogSync, type UseFoodCatalogSyncReturn } from './useFoodCatalogSync'

// 實作已收斂進 offline/catalogStack.ts，這裡改成跟 offline/pushQueue.spec.ts／pullSync.spec.ts
// 同一套「mock ../api、其餘用真的 Dexie（fake-indexeddb）」策略，而不是 mock 內部檔案路徑——
// 這樣才驗得到 catalogStack.ts 真的把食物庫的設定（module／欄位映射／錯誤文字）接對了。
const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  sync: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

let isOnlineRef: Ref<boolean> = ref(true)
let isPwaStandaloneRef: Ref<boolean> = ref(true)

vi.mock('../api', () => ({
  foodItemAPI: {
    create: mocks.create,
    sync: mocks.sync,
  },
}))

vi.mock('@/core/device/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: isOnlineRef }),
}))

vi.mock('@/core/device/useIsPwaStandalone', () => ({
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
    vendors: [],
    categoryId: null,
    categoryName: null,
    caffeine: null,
    allergens: null,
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
  beforeEach(async () => {
    vi.clearAllMocks()
    isOnlineRef = ref(true)
    isPwaStandaloneRef = ref(true)
    await offlineDb.foodCatalogMirror.clear()
    await offlineDb.syncMeta.clear()

    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
    localStorage.clear()
    // 手動同步有執行層權限閘門（M-029）：測同步機制本身時比照使用者仍有模組權限
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [SystemModuleCode.FOOD_LIB],
      },
    } as never)

    mocks.sync.mockResolvedValue({ result: true, data: { items: [] } })
  })

  it('searchOffline／listOffline 直接讀本地目錄快取，不打 API', async () => {
    await offlineDb.foodCatalogMirror.put(foodRecord())
    await offlineDb.foodCatalogMirror.put(foodRecord({ clientUuid: 'food-2', name: '地瓜' }))

    const { state, unmount } = mountSync()
    await flushPromises()

    const all = await state.listOffline()
    const searched = await state.searchOffline('地瓜')

    expect(all.map((r) => r.clientUuid).sort()).toEqual(['food-1', 'food-2'])
    expect(searched.map((r) => r.clientUuid)).toEqual(['food-2'])
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.sync).not.toHaveBeenCalled()
    unmount()
  })

  it('createOffline 寫入 pending_create 草稿，不會直接打 API', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()

    const created = await state.createOffline({
      name: '自製便當',
      brand: null,
      vendors: [],
      categoryId: null,
      categoryName: null,
      caffeine: null,
      allergens: null,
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

    expect(created.name).toBe('自製便當')
    expect(created.syncStatus).toBe('pending_create')
    expect(mocks.create).not.toHaveBeenCalled()

    const stored = await offlineDb.foodCatalogMirror.get(created.clientUuid)
    expect(stored?.syncStatus).toBe('pending_create')
    unmount()
  })

  it('syncNow 依序推送待送出草稿、再從伺服器拉取異動', async () => {
    await offlineDb.foodCatalogMirror.put(
      foodRecord({ clientUuid: 'food-pending', serverId: null, syncStatus: 'pending_create' }),
    )
    mocks.create.mockResolvedValue({
      result: true,
      data: { id: 99, is_public: true, parent_id: null, updated_at: '2026-02-01T00:00:00Z' },
    })

    const { state, unmount } = mountSync()
    await flushPromises()

    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.sync).not.toHaveBeenCalled()

    await state.syncNow()

    expect(mocks.create).toHaveBeenCalledTimes(1)
    expect(mocks.sync).toHaveBeenCalledTimes(1)
    const synced = await offlineDb.foodCatalogMirror.get('food-pending')
    expect(synced?.syncStatus).toBe('synced')
    expect(synced?.serverId).toBe(99)
    unmount()
  })

  it('離線時 syncNow 為 no-op', async () => {
    isOnlineRef.value = false
    const { state, unmount } = mountSync()
    await flushPromises()

    await state.syncNow()

    expect(mocks.sync).not.toHaveBeenCalled()
    unmount()
  })

  it('關閉該模組同步開關時 syncNow 為 no-op', async () => {
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FOOD_LIB, false)
    const { state, unmount } = mountSync()
    await flushPromises()

    await state.syncNow()

    expect(mocks.sync).not.toHaveBeenCalled()
    unmount()
  })

  it('非 PWA standalone（一般瀏覽器分頁）時 syncNow 為 no-op，避免寫入本地 Dexie', async () => {
    isPwaStandaloneRef.value = false
    const { state, unmount } = mountSync()
    await flushPromises()

    expect(state.shouldUseOnlinePath.value).toBe(false)
    await state.syncNow()

    expect(mocks.sync).not.toHaveBeenCalled()
    unmount()
  })

  it('pull sync 失敗（非斷線）時顯示錯誤但不拋出', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    const error = new AppError({ message: '同步失敗', code: 'UNKNOWN', status: 500, handled: true })
    mocks.sync.mockRejectedValueOnce(error)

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
    const error = new AppError({
      message: '無法連線到伺服器',
      code: 'UNKNOWN',
      status: 0,
      handled: true,
    })
    mocks.sync.mockRejectedValueOnce(error)

    await state.syncNow()

    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('isOnline 由 false 轉 true 時不會自動觸發同步（背景同步統一由 syncOrchestrator 負責）', async () => {
    isOnlineRef.value = false
    const { state, unmount } = mountSync()
    await flushPromises()

    isOnlineRef.value = true
    await flushPromises()

    expect(mocks.sync).not.toHaveBeenCalled()

    await state.syncNow()
    expect(mocks.sync).toHaveBeenCalledTimes(1)
    unmount()
  })
})
