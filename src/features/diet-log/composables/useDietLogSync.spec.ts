import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { offlineDb } from '@/offline/storage/db'
import { SystemModuleCode } from '@/core/types'
import type { FoodCatalogMirrorRecord } from '@/features/food-library/offline/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import { useDietLogSync, type UseDietLogSyncReturn } from './useDietLogSync'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  syncFromServer: vi.fn(),
  resolveFoodServerId: vi.fn(),
}))

let isOnlineRef: Ref<boolean> = ref(true)
// 預設模擬 PWA standalone：既有情境測的是 PWA 裝置的離線降級行為；非 PWA 強制走線上路徑
// 的行為另外用獨立測試涵蓋。
let isPwaStandaloneRef: Ref<boolean> = ref(true)

vi.mock('../api', () => ({
  dietLogAPI: {
    create: mocks.create,
    update: mocks.update,
    delete: mocks.delete,
    list: vi.fn(),
    sync: vi.fn(),
  },
}))

vi.mock('../offline/pullSync', () => ({
  syncFromServer: mocks.syncFromServer,
}))

vi.mock('@/features/food-library/offline/pushQueue', () => ({
  resolveFoodServerId: mocks.resolveFoodServerId,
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

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: vi.fn(),
    warning: vi.fn(),
  },
}))

function foodRecord(overrides: Partial<FoodCatalogMirrorRecord> = {}): FoodCatalogMirrorRecord {
  return {
    clientUuid: 'food-1',
    serverId: 3,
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

const INPUT_CASE_A = {
  recordAt: '2026-07-25T04:00:00Z',
  mealType: 'breakfast' as const,
  servingCount: 1,
  food: foodRecord({ serverId: 3 }),
}

const INPUT_CASE_B = {
  recordAt: '2026-07-26T04:00:00Z',
  mealType: 'lunch' as const,
  servingCount: 2,
  food: foodRecord({ clientUuid: 'food-custom', serverId: null }),
}

const SERVER_RESPONSE = {
  id: 1,
  client_uuid: 'server-uuid',
  food_item_id: 3,
  record_at: '2026-07-25T04:00:00Z',
  meal_type: 'breakfast',
  meal_type_label: '早餐',
  serving_count: 1,
  snapshot_food_name: '雞胸肉',
  snapshot_brand: null,
  snapshot_unit: 'g',
  logged_calories: 165,
  logged_protein: 31,
  logged_fat: 3.6,
  logged_carbs: 0,
  logged_sodium: 74,
  display_title: '雞胸肉 (x1)',
  updated_at: '2026-07-25T05:00:00Z',
}

interface MountedSync {
  state: UseDietLogSyncReturn
  unmount: () => void
}

function mountSync(): MountedSync {
  let captured: UseDietLogSyncReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useDietLogSync()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useDietLogSync did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useDietLogSync', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.dietLogMirror.clear()
    isOnlineRef = ref(true)
    isPwaStandaloneRef = ref(true)

    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
    localStorage.clear()
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [SystemModuleCode.DIET_LOG],
      },
    } as never)
    // 同步偏好精靈跑完前預設關閉；這裡測的是同步機制本身，比照使用者已經開啟同步的前提設定。
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.DIET_LOG, true)

    mocks.create.mockResolvedValue({ result: true, data: SERVER_RESPONSE })
    mocks.update.mockResolvedValue({ result: true, data: SERVER_RESPONSE })
    mocks.delete.mockResolvedValue({ result: true, data: true })
    mocks.syncFromServer.mockResolvedValue(undefined)
    mocks.resolveFoodServerId.mockResolvedValue(30)
  })

  it('L-088：草稿已寫入但待同步清單刷新失敗時仍回傳 UUID，草稿保留在本機', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { state, unmount } = mountSync()
    await flushPromises()

    const where = vi.spyOn(offlineDb.dietLogMirror, 'where').mockImplementationOnce(() => {
      throw new Error('storage read failed')
    })
    const clientUuid = await state.createOffline(INPUT_CASE_A)
    where.mockRestore()

    expect(clientUuid).toEqual(expect.any(String))
    expect(await offlineDb.dietLogMirror.get(clientUuid)).toMatchObject({
      syncStatus: 'pending_create',
    })
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
    unmount()
  })

  it('createOffline 寫入本機草稿，同步成功後原地標成 synced（不刪除），並觸發 pull sync', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()

    await state.createOffline(INPUT_CASE_A)
    await flushPromises()
    expect(state.drafts.value).toHaveLength(1)
    const clientUuid = state.drafts.value[0]?.clientUuid as string

    await state.syncNow()
    await flushPromises()

    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ food_item_id: 3, serving_count: 1, meal_type: 'breakfast' }),
    )
    expect(state.drafts.value).toHaveLength(0)
    const mirrorRow = await offlineDb.dietLogMirror.get(clientUuid)
    expect(mirrorRow?.syncStatus).toBe('synced')
    expect(mirrorRow?.serverId).toBe(1)
    expect(mocks.syncFromServer).toHaveBeenCalled()
    unmount()
  })

  it('案例 B（自訂食物尚未推送）：push 前先呼叫 resolveFoodServerId 解析伺服器 id', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_B)

    await state.syncNow()

    expect(mocks.resolveFoodServerId).toHaveBeenCalledWith('food-custom')
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ food_item_id: 30 }))
    unmount()
  })

  it('案例 B 解析失敗（回傳 null）：整包放棄這次 push，不呼叫 create，留待下次重試', async () => {
    mocks.resolveFoodServerId.mockResolvedValueOnce(null)
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_B)

    await state.syncNow()

    expect(mocks.create).not.toHaveBeenCalled()
    expect(state.drafts.value).toHaveLength(1)
    expect(state.drafts.value[0]?.syncStatus).toBe('pending_create')
    unmount()
  })

  it('離線時 syncNow 為 no-op，也不觸發 pull sync', async () => {
    isOnlineRef.value = false
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)

    await state.syncNow()

    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.syncFromServer).not.toHaveBeenCalled()
    expect(state.drafts.value).toHaveLength(1)
    unmount()
  })

  it('關閉該模組同步開關時 syncNow 為 no-op', async () => {
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.DIET_LOG, false)
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)

    await state.syncNow()

    expect(mocks.create).not.toHaveBeenCalled()
    unmount()
  })

  it('非 PWA standalone：即使離線且同步開關關閉，shouldUseOnlinePath 仍強制為 true', async () => {
    isOnlineRef.value = false
    isPwaStandaloneRef.value = false
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.DIET_LOG, false)
    const { state, unmount } = mountSync()

    expect(state.shouldUseOnlinePath.value).toBe(true)
    unmount()
  })

  it('403 權限不足：標記 blocked，可用 retryBlocked 手動重試', async () => {
    mocks.create.mockRejectedValueOnce(
      new AppError({ message: '權限不足', code: 'AUTH_ACCESS_DENIED', status: 403, handled: true }),
    )
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)

    await state.syncNow()
    expect(state.drafts.value[0]?.syncStatus).toBe('blocked')

    const clientUuid = state.drafts.value[0]?.clientUuid as string
    await state.retryBlocked(clientUuid)

    expect(mocks.create).toHaveBeenCalledTimes(2)
    expect(state.drafts.value).toHaveLength(0)
    unmount()
  })

  it('離線失敗（status 0）中止整個佇列，不重複跳訊息，也不觸發 pull sync', async () => {
    mocks.create.mockRejectedValue(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountSync()
    await flushPromises()
    mocks.syncFromServer.mockClear()
    await state.createOffline({ ...INPUT_CASE_A, recordAt: '2026-07-25T04:00:00Z' })
    await state.createOffline({ ...INPUT_CASE_A, recordAt: '2026-07-26T04:00:00Z' })

    await state.syncNow()

    expect(mocks.create).toHaveBeenCalledTimes(1)
    expect(state.drafts.value.every((d) => d.syncStatus === 'pending_create')).toBe(true)
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    expect(mocks.syncFromServer).not.toHaveBeenCalled()
    unmount()
  })

  it('pending_update 遇到 404：視為已被其他裝置刪除，靜默移除', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)
    const clientUuid = state.drafts.value[0]?.clientUuid as string
    await offlineDb.dietLogMirror.update(clientUuid, {
      serverId: 42,
      syncStatus: 'pending_update',
    })
    await state.refreshDrafts()
    mocks.update.mockRejectedValueOnce(
      new AppError({ message: 'not found', code: 'RES_NOT_FOUND', status: 404, handled: true }),
    )

    await state.syncNow()

    expect(state.drafts.value).toHaveLength(0)
    expect(await offlineDb.dietLogMirror.get(clientUuid)).toBeUndefined()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('deleteOffline 對已同步過的草稿改為 pending_delete，syncNow 呼叫 DELETE 後從鏡像整列移除', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)
    const clientUuid = state.drafts.value[0]?.clientUuid as string
    await offlineDb.dietLogMirror.update(clientUuid, { serverId: 42 })
    await state.refreshDrafts()

    await state.deleteOffline(clientUuid)
    expect(state.drafts.value[0]?.syncStatus).toBe('pending_delete')

    await state.syncNow()

    expect(mocks.delete).toHaveBeenCalledWith(42)
    expect(state.drafts.value).toHaveLength(0)
    expect(await offlineDb.dietLogMirror.get(clientUuid)).toBeUndefined()
    unmount()
  })

  it('pending_delete 但從未有 serverId：直接本機移除，不呼叫 DELETE API', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)
    const clientUuid = state.drafts.value[0]?.clientUuid as string
    await offlineDb.dietLogMirror.update(clientUuid, { syncStatus: 'pending_delete' })
    await state.refreshDrafts()

    await state.syncNow()

    expect(mocks.delete).not.toHaveBeenCalled()
    expect(await offlineDb.dietLogMirror.get(clientUuid)).toBeUndefined()
    unmount()
  })

  it('isOnline 由 false 轉 true 時不會自動觸發同步（背景同步統一由 syncOrchestrator 負責）', async () => {
    isOnlineRef.value = false
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)
    await flushPromises()
    expect(mocks.create).not.toHaveBeenCalled()

    isOnlineRef.value = true
    await flushPromises()
    await flushPromises()

    expect(mocks.create).not.toHaveBeenCalled()

    await state.syncNow()
    expect(mocks.create).toHaveBeenCalled()
    unmount()
  })
})
