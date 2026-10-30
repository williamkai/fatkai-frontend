import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError, isServerUnreachable } from '@/core/http/errors'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type {
  FoodCatalogMirrorRecord,
  OfflineFoodInput,
} from '@/features/food-library/offline/types'
import type { FoodSyncItem } from '@/features/food-library/types'
import {
  createCatalogOfflineStack,
  type UseCatalogSyncReturn,
} from '@/offline/mirror/createCatalogOfflineStack'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { offlineDb } from '@/offline/storage/db'

/**
 * 這裡刻意不重用 food-library 的真實 syncErrorMessage／toApiCreateData／matchesSearch，改用一組
 * 只取子集欄位的假設定，證明 createCatalogOfflineStack 真的照 config 運作，不是內部偷偷寫死
 * 食物庫的欄位名稱或文字。Dexie table 借用 offlineDb.foodCatalogMirror（形狀相容），
 * `syncModuleKey` 用專屬字串跟食物庫本身的 pull sync 游標分開，互不干擾。
 */
const TEST_SYNC_MODULE_KEY = 'stackFactoryTest'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  sync: vi.fn(),
}))

const toastMock = vi.hoisted(() => vi.fn())

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: toastMock,
}))

let isOnlineRef: Ref<boolean> = ref(true)
let isPwaStandaloneRef: Ref<boolean> = ref(true)

vi.mock('@/core/device/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: isOnlineRef }),
}))

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: isPwaStandaloneRef }),
}))

function buildStack() {
  return createCatalogOfflineStack<
    FoodCatalogMirrorRecord,
    OfflineFoodInput,
    FoodSyncItem,
    { name: string; client_uuid: string },
    { name: string },
    { id: number; is_public: boolean; parent_id: number | null; updated_at: string },
    FoodCatalogMirrorRecord['syncStatus']
  >({
    table: offlineDb.foodCatalogMirror,
    module: SystemModuleCode.FOOD_LIB,
    syncModuleKey: TEST_SYNC_MODULE_KEY,
    statuses: {
      pendingCreate: 'pending_create',
      synced: 'synced',
      conflict: 'conflict',
      blocked: 'blocked',
    },
    api: {
      create: mocks.create,
      update: mocks.update,
      sync: mocks.sync,
    },
    toApiCreateData: (draft) => ({ name: draft.name, client_uuid: draft.clientUuid }),
    toApiUpdateData: (draft) => ({ name: draft.name }),
    toMirrorRecord: (item) => ({
      clientUuid: item.client_uuid,
      serverId: item.id,
      name: item.name,
      brand: item.brand,
      vendors: item.vendors,
      categoryId: item.category_id,
      categoryName: item.category_name,
      caffeine: item.caffeine,
      allergens: item.allergens,
      description: item.description,
      servingAmount: item.serving_amount,
      servingUnit: item.serving_unit,
      totalServings: item.total_servings,
      calories: item.calories,
      protein: item.protein,
      fat: item.fat,
      carbohydrates: item.carbohydrates,
      saturatedFat: item.saturated_fat,
      transFat: item.trans_fat,
      sugar: item.sugar,
      fiber: item.fiber,
      sodium: item.sodium,
      isPublic: item.is_public,
      creatorId: item.creator_id,
      parentId: item.parent_id,
      imageUrl: item.image_url ?? null,
      updatedAt: item.updated_at,
    }),
    matchesSearch: (record, keyword) => record.name.toLowerCase().includes(keyword),
    syncErrorMessage: 'stack-test 同步失敗',
  })
}

const INPUT: OfflineFoodInput = {
  name: '測試草稿',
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
  calories: 100,
  protein: 1,
  fat: 1,
  carbohydrates: 1,
  saturatedFat: null,
  transFat: null,
  sugar: null,
  fiber: null,
  sodium: null,
}

function syncItem(overrides: Partial<FoodSyncItem> = {}): FoodSyncItem {
  return {
    id: 1,
    client_uuid: 'sync-1',
    display_title: '伺服器項目',
    name: '伺服器項目',
    brand: null,
    vendors: [],
    category_id: null,
    category_name: null,
    manufacturer: null,
    source_label: null,
    caffeine: null,
    allergens: null,
    description: null,
    image_url: null,
    serving_amount: 100,
    serving_unit: 'g',
    total_servings: 1,
    calories: 50,
    protein: 1,
    fat: 1,
    carbohydrates: 1,
    saturated_fat: null,
    trans_fat: null,
    sugar: null,
    fiber: null,
    sodium: null,
    is_public: true,
    creator_id: null,
    parent_id: null,
    updated_at: '2026-03-01T00:00:00Z',
    deleted_at: null,
    ...overrides,
  }
}

describe('createCatalogOfflineStack', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.foodCatalogMirror.clear()
    await offlineDb.syncMeta.clear()
  })

  describe('mirror repository', () => {
    it('createOfflineRecord 補上共用預設值並標記 pending_create', async () => {
      const stack = buildStack()
      const record = await stack.createOfflineRecord(INPUT)

      expect(record.syncStatus).toBe('pending_create')
      expect(record.serverId).toBeNull()
      expect(record.isPublic).toBe(true)
      expect(record.name).toBe('測試草稿')
      expect(await offlineDb.foodCatalogMirror.get(record.clientUuid)).toEqual(record)
    })

    it('searchCatalog 依 config.matchesSearch 過濾，關鍵字為空回傳全部', async () => {
      const stack = buildStack()
      await stack.createOfflineRecord({ ...INPUT, name: '雞胸肉' })
      await stack.createOfflineRecord({ ...INPUT, name: '地瓜' })

      expect((await stack.searchCatalog('地瓜')).map((r) => r.name)).toEqual(['地瓜'])
      expect((await stack.searchCatalog('')).length).toBe(2)
    })
  })

  describe('createOnlineFirst', () => {
    it('成功但伺服器回傳不同的 client_uuid：本機主鍵採伺服器登記的鍵', async () => {
      const stack = buildStack()
      const serverUuid = 'aaaaaaaa-0000-4000-8000-000000000003'
      mocks.create.mockResolvedValue({
        result: true,
        data: {
          id: 42,
          is_public: false,
          parent_id: 7,
          updated_at: '2026-03-02T00:00:00Z',
          client_uuid: serverUuid,
        },
      })

      const result = await stack.createOnlineFirst(INPUT)

      expect(result.status).toBe('synced')
      if (result.status !== 'synced') return
      expect(result.record.clientUuid).toBe(serverUuid)
      expect(await offlineDb.foodCatalogMirror.where('serverId').equals(42).count()).toBe(1)
    })

    it('成功：payload 帶 client_uuid，直接寫成 synced 列並帶入伺服器回傳欄位', async () => {
      const stack = buildStack()
      mocks.create.mockResolvedValue({
        result: true,
        data: { id: 42, is_public: false, parent_id: 7, updated_at: '2026-03-02T00:00:00Z' },
      })

      const result = await stack.createOnlineFirst(INPUT)

      expect(result.status).toBe('synced')
      if (result.status !== 'synced') return
      expect(mocks.create).toHaveBeenCalledWith({
        name: '測試草稿',
        client_uuid: result.record.clientUuid,
      })
      expect(await offlineDb.foodCatalogMirror.get(result.record.clientUuid)).toMatchObject({
        syncStatus: 'synced',
        serverId: 42,
        isPublic: false,
        parentId: 7,
        updatedAt: '2026-03-02T00:00:00Z',
        name: '測試草稿',
      })
    })

    it('連不上伺服器（status 0／閘道 503）：改存同一個 clientUuid 的本機草稿', async () => {
      const stack = buildStack()
      for (const status of [0, 503]) {
        mocks.create.mockRejectedValueOnce(
          new AppError({ message: '斷線', code: 'UNKNOWN', status, handled: false }),
        )

        const result = await stack.createOnlineFirst(INPUT)

        expect(result.status).toBe('draft')
        if (result.status !== 'draft') return
        const sent = mocks.create.mock.lastCall?.[0] as { client_uuid: string }
        expect(sent.client_uuid).toBe(result.record.clientUuid)
        expect(await offlineDb.foodCatalogMirror.get(result.record.clientUuid)).toMatchObject({
          syncStatus: 'pending_create',
          serverId: null,
        })
      }
    })

    it('伺服器拒絕（4xx 或 result: false）：回傳 rejected，本機不寫入任何列', async () => {
      const stack = buildStack()
      const validationError = new AppError({
        message: '資料格式錯誤',
        code: 'VALIDATION_ERROR',
        status: 422,
        handled: true,
      })
      mocks.create.mockRejectedValueOnce(validationError)
      expect(await stack.createOnlineFirst(INPUT)).toEqual({
        status: 'rejected',
        error: validationError,
      })

      mocks.create.mockResolvedValueOnce({ result: false, message: '名稱重複', data: null })
      const result = await stack.createOnlineFirst(INPUT)
      expect(result.status).toBe('rejected')
      if (result.status !== 'rejected') return
      expect(result.error).toBeInstanceOf(AppError)
      expect((result.error as AppError).message).toBe('名稱重複')
      expect((result.error as AppError).handled).toBe(false)

      expect(await offlineDb.foodCatalogMirror.count()).toBe(0)
    })
  })

  describe('push queue', () => {
    it('pushDraft 成功但伺服器回傳不同的 client_uuid（重用既有 Fork）：本機只留一列，以伺服器的鍵為準', async () => {
      const stack = buildStack()
      const draft = await stack.createOfflineRecord(INPUT)
      const serverUuid = 'aaaaaaaa-0000-4000-8000-000000000001'
      mocks.create.mockResolvedValue({
        result: true,
        data: {
          id: 42,
          is_public: false,
          parent_id: 7,
          updated_at: '2026-03-02T00:00:00Z',
          client_uuid: serverUuid,
        },
      })

      expect(await stack.pushDraft(draft)).toBe('ok')

      expect(await offlineDb.foodCatalogMirror.get(draft.clientUuid)).toBeUndefined()
      expect(await offlineDb.foodCatalogMirror.get(serverUuid)).toMatchObject({
        serverId: 42,
        syncStatus: 'synced',
      })
      expect(await offlineDb.foodCatalogMirror.where('serverId').equals(42).count()).toBe(1)
    })

    it('pushDraft 時伺服器的鍵已因 pull 先存在：丟掉草稿列，不留同一 serverId 的兩列', async () => {
      const stack = buildStack()
      const draft = await stack.createOfflineRecord(INPUT)
      const serverUuid = 'aaaaaaaa-0000-4000-8000-000000000002'
      await offlineDb.foodCatalogMirror.put({
        ...draft,
        clientUuid: serverUuid,
        serverId: 42,
        syncStatus: 'synced',
      })
      mocks.create.mockResolvedValue({
        result: true,
        data: {
          id: 42,
          is_public: false,
          parent_id: 7,
          updated_at: '2026-03-02T00:00:00Z',
          client_uuid: serverUuid,
        },
      })

      expect(await stack.pushDraft(draft)).toBe('ok')

      expect(await offlineDb.foodCatalogMirror.get(draft.clientUuid)).toBeUndefined()
      expect(await offlineDb.foodCatalogMirror.where('serverId').equals(42).count()).toBe(1)
    })

    it('pushDraft 成功後標記 synced 並帶入伺服器回傳欄位', async () => {
      const stack = buildStack()
      const draft = await stack.createOfflineRecord(INPUT)
      mocks.create.mockResolvedValue({
        result: true,
        data: { id: 42, is_public: false, parent_id: 7, updated_at: '2026-03-02T00:00:00Z' },
      })

      const outcome = await stack.pushDraft(draft)

      expect(outcome).toBe('ok')
      const updated = await offlineDb.foodCatalogMirror.get(draft.clientUuid)
      expect(updated).toMatchObject({
        syncStatus: 'synced',
        serverId: 42,
        isPublic: false,
        parentId: 7,
        updatedAt: '2026-03-02T00:00:00Z',
      })
    })

    describe('推送期間又被編輯', () => {
      const SERVER_FIRST = {
        result: true,
        data: { id: 42, is_public: true, parent_id: null, updated_at: '2026-03-02T00:00:00Z' },
      }
      const SERVER_SECOND = {
        result: true,
        data: { id: 42, is_public: true, parent_id: null, updated_at: '2026-03-02T00:00:09Z' },
      }

      it('create 回應回來前草稿被編輯：保留較新內容、記下 serverId、維持待送出，並立刻以 update 補送', async () => {
        const stack = buildStack()
        const draft = await stack.createOfflineRecord(INPUT)
        mocks.create.mockImplementation(async () => {
          // 模擬請求在途時使用者編輯了這筆草稿
          await stack.updateLocalFields(draft.clientUuid, { name: '編輯後的名稱' })
          return SERVER_FIRST
        })
        mocks.update.mockResolvedValue(SERVER_SECOND)

        const outcome = await stack.pushDraft(draft)

        expect(outcome).toBe('ok')
        expect(mocks.create).toHaveBeenCalledTimes(1)
        expect(mocks.create).toHaveBeenCalledWith({
          name: '測試草稿',
          client_uuid: draft.clientUuid,
        })
        expect(mocks.update).toHaveBeenCalledTimes(1)
        expect(mocks.update).toHaveBeenCalledWith(42, { name: '編輯後的名稱' })
        const stored = await offlineDb.foodCatalogMirror.get(draft.clientUuid)
        expect(stored).toMatchObject({
          syncStatus: 'synced',
          serverId: 42,
          name: '編輯後的名稱',
          updatedAt: '2026-03-02T00:00:09Z',
        })
      })

      it('update 補送時又被編輯：最多補送有限次數，未送完的內容仍留在本機並維持待送出', async () => {
        const stack = buildStack()
        const draft = await stack.createOfflineRecord(INPUT)
        let edits = 0
        const editWhileInFlight = async () => {
          edits += 1
          await stack.updateLocalFields(draft.clientUuid, { name: `第 ${edits} 次編輯` })
          return SERVER_FIRST
        }
        mocks.create.mockImplementation(editWhileInFlight)
        mocks.update.mockImplementation(editWhileInFlight)

        const outcome = await stack.pushDraft(draft)

        expect(outcome).toBe('ok')
        // 1 次 create ＋ 2 次 update 補送後停止，交給下一輪背景同步
        expect(mocks.create).toHaveBeenCalledTimes(1)
        expect(mocks.update).toHaveBeenCalledTimes(2)
        const stored = await offlineDb.foodCatalogMirror.get(draft.clientUuid)
        expect(stored).toMatchObject({ syncStatus: 'pending_create', serverId: 42 })
        expect(stored?.name).toBe('第 3 次編輯')
      })

      it('已有 serverId 的待送出草稿（上一輪未補完）直接走 update，不再 create', async () => {
        const stack = buildStack()
        const draft = await stack.createOfflineRecord(INPUT)
        await offlineDb.foodCatalogMirror.update(draft.clientUuid, { serverId: 42 })
        mocks.update.mockResolvedValue(SERVER_SECOND)

        const stored = await offlineDb.foodCatalogMirror.get(draft.clientUuid)
        const outcome = await stack.pushDraft(stored!)

        expect(outcome).toBe('ok')
        expect(mocks.create).not.toHaveBeenCalled()
        expect(mocks.update).toHaveBeenCalledWith(42, { name: '測試草稿' })
        expect((await offlineDb.foodCatalogMirror.get(draft.clientUuid))?.syncStatus).toBe('synced')
      })

      it('補送 update 撞到 409（同名衝突）標記 conflict，內容保留給使用者處理', async () => {
        const stack = buildStack()
        const draft = await stack.createOfflineRecord(INPUT)
        await offlineDb.foodCatalogMirror.update(draft.clientUuid, { serverId: 42 })
        mocks.update.mockRejectedValueOnce(
          new AppError({ message: '衝突', code: 'CONFLICT', status: 409, handled: true }),
        )

        const stored = await offlineDb.foodCatalogMirror.get(draft.clientUuid)
        expect(await stack.pushDraft(stored!)).toBe('skip')
        expect((await offlineDb.foodCatalogMirror.get(draft.clientUuid))?.syncStatus).toBe(
          'conflict',
        )
      })

      it('regression：推送期間的編輯不會被後續 pull 以伺服器舊內容覆蓋', async () => {
        const stack = buildStack()
        const draft = await stack.createOfflineRecord(INPUT)
        mocks.create.mockImplementation(async () => {
          await stack.updateLocalFields(draft.clientUuid, { name: '編輯後的名稱' })
          return SERVER_FIRST
        })
        // 補送 update 暫時連不上：本機維持待送出（含 serverId）
        mocks.update.mockRejectedValueOnce(
          new AppError({ message: '斷線', code: 'NETWORK', status: 0, handled: true }),
        )
        expect(await stack.pushDraft(draft)).toBe('network-down')

        // 這時 pull 取回伺服器舊內容：本機仍是 pending_create，必須被略過而不是覆蓋
        mocks.sync.mockResolvedValue({
          result: true,
          data: {
            items: [
              syncItem({
                id: 42,
                client_uuid: draft.clientUuid,
                name: '伺服器舊內容',
                updated_at: '2026-03-02T00:00:00Z',
              }),
            ],
            total: 1,
            page: 1,
            per_page: 100,
          },
        })
        await stack.syncFromServer().catch(() => undefined)

        expect((await offlineDb.foodCatalogMirror.get(draft.clientUuid))?.name).toBe('編輯後的名稱')
      })
    })

    it('pushDraft 遇到非 pending_create 的列直接 skip，不打 API', async () => {
      const stack = buildStack()
      const draft = await stack.createOfflineRecord(INPUT)
      await stack.setStatus(draft.clientUuid, 'synced')
      const stored = await offlineDb.foodCatalogMirror.get(draft.clientUuid)

      const outcome = await stack.pushDraft(stored!)

      expect(outcome).toBe('skip')
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('pushDraft 遇到 403 標記 blocked，409 標記 conflict，斷線回傳 network-down', async () => {
      const stack = buildStack()

      const blockedDraft = await stack.createOfflineRecord(INPUT)
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '無權限', code: 'FORBIDDEN', status: 403, handled: true }),
      )
      expect(await stack.pushDraft(blockedDraft)).toBe('skip')
      expect((await offlineDb.foodCatalogMirror.get(blockedDraft.clientUuid))?.syncStatus).toBe(
        'blocked',
      )

      const conflictDraft = await stack.createOfflineRecord(INPUT)
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '衝突', code: 'CONFLICT', status: 409, handled: true }),
      )
      expect(await stack.pushDraft(conflictDraft)).toBe('skip')
      expect((await offlineDb.foodCatalogMirror.get(conflictDraft.clientUuid))?.syncStatus).toBe(
        'conflict',
      )

      const networkDraft = await stack.createOfflineRecord(INPUT)
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '斷線', code: 'NETWORK', status: 0, handled: true }),
      )
      expect(await stack.pushDraft(networkDraft)).toBe('network-down')
    })

    it('regression：422 資料錯誤標記 conflict 並回傳 skip，不擋後面的草稿', async () => {
      const stack = buildStack()
      const bad = await stack.createOfflineRecord(INPUT)
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '數值超出範圍', code: 'VALIDATION', status: 422, handled: true }),
      )

      expect(await stack.pushDraft(bad)).toBe('skip')
      expect((await offlineDb.foodCatalogMirror.get(bad.clientUuid))?.syncStatus).toBe('conflict')
    })

    it('regression：同一筆 clientUuid 併發呼叫 pushDraft 只會真的打一次 API', async () => {
      const stack = buildStack()
      const draft = await stack.createOfflineRecord(INPUT)
      let resolveCreate: (value: {
        result: boolean
        data: { id: number; is_public: boolean; parent_id: number | null; updated_at: string }
      }) => void = () => undefined
      mocks.create.mockReturnValue(
        new Promise((resolve) => {
          resolveCreate = resolve
        }),
      )

      const first = stack.pushDraft(draft)
      const second = stack.pushDraft(draft)

      expect(mocks.create).toHaveBeenCalledTimes(1)
      resolveCreate({
        result: true,
        data: { id: 99, is_public: true, parent_id: null, updated_at: '2026-03-03T00:00:00Z' },
      })
      await expect(Promise.all([first, second])).resolves.toEqual(['ok', 'ok'])

      // 進行中的鎖要在結束後釋放，同一筆之後（例如又離線建立一次）仍能重新真的推送
      const secondDraft = await stack.createOfflineRecord(INPUT)
      mocks.create.mockResolvedValueOnce({
        result: true,
        data: { id: 100, is_public: true, parent_id: null, updated_at: '2026-03-04T00:00:00Z' },
      })
      expect(await stack.pushDraft(secondDraft)).toBe('ok')
      expect(mocks.create).toHaveBeenCalledTimes(2)
    })

    it('resolveServerId：已有 serverId 直接回傳，尚未推送則立刻推送一次', async () => {
      const stack = buildStack()
      const synced = await stack.createOfflineRecord(INPUT)
      await offlineDb.foodCatalogMirror.update(synced.clientUuid, { serverId: 5 })
      expect(await stack.resolveServerId(synced.clientUuid)).toBe(5)
      expect(mocks.create).not.toHaveBeenCalled()

      const pending = await stack.createOfflineRecord(INPUT)
      mocks.create.mockResolvedValue({
        result: true,
        data: { id: 88, is_public: true, parent_id: null, updated_at: '2026-03-03T00:00:00Z' },
      })
      expect(await stack.resolveServerId(pending.clientUuid)).toBe(88)
    })

    it('推送草稿時伺服器完全沒回應，resolveServerId 拋出「連不上」而非回傳 null', async () => {
      const stack = buildStack()
      const draft = await stack.createOfflineRecord(INPUT)
      mocks.create.mockRejectedValue(
        new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
      )

      // 呼叫端（飲食／健身紀錄）靠 isServerUnreachable() 決定改存本機草稿；回傳 null 會被誤判成「找不到」
      const error = await stack.resolveServerId(draft.clientUuid).catch((e: unknown) => e)
      expect(isServerUnreachable(error)).toBe(true)
      const viaNumericId = await stack
        .resolveOnlineNumericId(localIdFromClientUuid(draft.clientUuid))
        .catch((e: unknown) => e)
      expect(isServerUnreachable(viaNumericId)).toBe(true)
      // 草稿維持待推送，恢復連線後由背景同步重試
      expect((await offlineDb.foodCatalogMirror.get(draft.clientUuid))?.syncStatus).toBe(
        'pending_create',
      )
    })

    it('resolveServerId：推送被伺服器拒絕（403 blocked）時仍回傳 null，不視為連不上', async () => {
      const stack = buildStack()
      const draft = await stack.createOfflineRecord(INPUT)
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '無權限', code: 'AUTH_ACCESS_DENIED', status: 403, handled: true }),
      )

      expect(await stack.resolveServerId(draft.clientUuid)).toBeNull()
      expect((await offlineDb.foodCatalogMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')
    })

    it('resolveByNumericId：正數依 serverId 找列、負數依 clientUuid 合成 id 反查，找不到回傳 null', async () => {
      const stack = buildStack()
      const synced = await stack.createOfflineRecord({ ...INPUT, name: '已同步' })
      await offlineDb.foodCatalogMirror.update(synced.clientUuid, {
        serverId: 42,
        syncStatus: 'synced',
      })
      const draft = await stack.createOfflineRecord({ ...INPUT, name: '草稿' })

      expect((await stack.resolveByNumericId(42))?.clientUuid).toBe(synced.clientUuid)
      expect(await stack.resolveByNumericId(999)).toBeNull()
      expect(
        (await stack.resolveByNumericId(localIdFromClientUuid(draft.clientUuid)))?.clientUuid,
      ).toBe(draft.clientUuid)
      // 已同步列的合成 id 一樣反查得到（畫面可能仍持有同步前的負數 id）
      expect(
        (await stack.resolveByNumericId(localIdFromClientUuid(synced.clientUuid)))?.clientUuid,
      ).toBe(synced.clientUuid)
    })

    it('resolveOnlineNumericId：正數直接沿用不查表，負數反查後先推送草稿取得 serverId', async () => {
      const stack = buildStack()
      expect(await stack.resolveOnlineNumericId(7)).toBe(7)

      const draft = await stack.createOfflineRecord(INPUT)
      mocks.create.mockResolvedValue({
        result: true,
        data: { id: 55, is_public: true, parent_id: null, updated_at: '2026-03-05T00:00:00Z' },
      })
      expect(await stack.resolveOnlineNumericId(localIdFromClientUuid(draft.clientUuid))).toBe(55)
      expect(mocks.create).toHaveBeenCalledTimes(1)
    })

    it('pushAllPending 把 conflict 計入 undelivered，仍繼續推送其餘草稿', async () => {
      const stack = buildStack()
      const first = await stack.createOfflineRecord({ ...INPUT, name: 'A' })
      const second = await stack.createOfflineRecord({ ...INPUT, name: 'B' })
      mocks.create.mockImplementation((payload: { name: string }) =>
        payload.name === 'A'
          ? Promise.reject(
              new AppError({ message: '衝突', code: 'CONFLICT', status: 409, handled: true }),
            )
          : Promise.resolve({
              result: true,
              data: { id: 9, is_public: true, parent_id: null, updated_at: '2026-03-05T00:00:00Z' },
            }),
      )

      const result = await stack.pushAllPending()

      expect(result).toEqual({ networkDown: false, undelivered: 1 })
      expect((await offlineDb.foodCatalogMirror.get(first.clientUuid))?.syncStatus).toBe('conflict')
      expect((await offlineDb.foodCatalogMirror.get(second.clientUuid))?.syncStatus).toBe('synced')
    })

    it('pushAllPending 遇到斷線就整批中止，其餘留給下次重試', async () => {
      const stack = buildStack()
      const first = await stack.createOfflineRecord({ ...INPUT, name: 'A' })
      const second = await stack.createOfflineRecord({ ...INPUT, name: 'B' })
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '斷線', code: 'NETWORK', status: 0, handled: true }),
      )

      const result = await stack.pushAllPending()

      expect(result.networkDown).toBe(true)
      expect(mocks.create).toHaveBeenCalledTimes(1)
      expect((await offlineDb.foodCatalogMirror.get(first.clientUuid))?.syncStatus).toBe(
        'pending_create',
      )
      expect((await offlineDb.foodCatalogMirror.get(second.clientUuid))?.syncStatus).toBe(
        'pending_create',
      )
    })
  })

  describe('pull sync', () => {
    it('依游標分頁抓到抓完為止，deleted_at 有值就刪除本地列', async () => {
      const stack = buildStack()
      mocks.sync
        .mockResolvedValueOnce({
          result: true,
          data: {
            items: Array.from({ length: 100 }, (_, i) => syncItem({ client_uuid: `c-${i}` })),
          },
        })
        .mockResolvedValueOnce({
          result: true,
          data: {
            items: [
              syncItem({ client_uuid: 'c-100', updated_at: '2026-03-05T00:00:00Z' }),
              syncItem({ client_uuid: 'c-1', deleted_at: '2026-03-06T00:00:00Z' }),
            ],
          },
        })

      await stack.syncFromServer()

      expect(mocks.sync).toHaveBeenCalledTimes(2)
      expect(await offlineDb.foodCatalogMirror.count()).toBe(100)
      expect(await offlineDb.foodCatalogMirror.get('c-1')).toBeUndefined()
      const meta = await offlineDb.syncMeta.get(TEST_SYNC_MODULE_KEY)
      expect(meta?.lastSyncedAt).toBe('2026-03-05T00:00:00Z')
    })
  })

  describe('useCatalogSync', () => {
    beforeEach(() => {
      isOnlineRef = ref(true)
      isPwaStandaloneRef = ref(true)
    })

    interface MountedSync {
      state: UseCatalogSyncReturn<FoodCatalogMirrorRecord, OfflineFoodInput>
      unmount: () => void
    }

    function mountSync(stack: ReturnType<typeof buildStack>): MountedSync {
      let captured: UseCatalogSyncReturn<FoodCatalogMirrorRecord, OfflineFoodInput> | null = null
      const pinia = createPinia()
      pinia.use(piniaPluginPersistedstate)
      setActivePinia(pinia)
      const wrapper = mount(
        defineComponent({
          setup() {
            captured = stack.useCatalogSync()
            return () => h('div')
          },
        }),
      )
      if (!captured) throw new Error('useCatalogSync did not initialize')
      return { state: captured, unmount: () => wrapper.unmount() }
    }

    it('shouldUseOnlinePath 需要 PWA standalone；目錄沒有同步開關，舊 persist 的關閉值也不影響', async () => {
      const stack = buildStack()
      const { state, unmount } = mountSync(stack)
      await flushPromises()

      useSyncSettingsStore().enabledModules[SystemModuleCode.FOOD_LIB] = false
      await flushPromises()
      expect(state.shouldUseOnlinePath.value).toBe(true)

      isPwaStandaloneRef.value = false
      await flushPromises()
      expect(state.shouldUseOnlinePath.value).toBe(false)

      unmount()
    })

    // 測試沒有登入使用者，hasModule 預設為 false 會讓 syncNow 提早返回；需要實際走同步流程的案例先放行
    const grantModule = (): void => {
      vi.spyOn(useAuthStore(), 'hasModule').mockReturnValue(true)
    }

    it('syncNow 遇到非斷線的 pull 錯誤仍會 resolve（不拋出）', async () => {
      const stack = buildStack()
      mocks.sync.mockRejectedValue(
        new AppError({ message: '同步失敗', code: 'UNKNOWN', status: 500, handled: true }),
      )
      const { state, unmount } = mountSync(stack)
      await flushPromises()

      await expect(state.syncNow()).resolves.toBeUndefined()
      expect(state.isSyncing.value).toBe(false)
      unmount()
    })

    it('syncNow 的 pull 遇到 503：標記伺服器不可用且不跳 toast', async () => {
      const stack = buildStack()
      mocks.sync.mockRejectedValue(
        new AppError({ message: '服務不可用', code: 'UNKNOWN', status: 503, handled: false }),
      )
      const { state, unmount } = mountSync(stack)
      await flushPromises()
      grantModule()
      toastMock.mockClear()

      await expect(state.syncNow()).resolves.toBeUndefined()

      expect(useServerAvailabilityStore().isServerAvailable).toBe(false)
      expect(toastMock).not.toHaveBeenCalled()
      unmount()
    })

    it('syncNow 的 push 連不上（503）：標記不可用並略過 pull', async () => {
      const stack = buildStack()
      await stack.createOfflineRecord({ ...INPUT, name: '待推送' })
      mocks.create.mockRejectedValue(
        new AppError({ message: '服務不可用', code: 'UNKNOWN', status: 503, handled: false }),
      )
      const { state, unmount } = mountSync(stack)
      await flushPromises()
      grantModule()
      mocks.sync.mockClear()

      await expect(state.syncNow()).resolves.toBeUndefined()

      expect(useServerAvailabilityStore().isServerAvailable).toBe(false)
      expect(mocks.sync).not.toHaveBeenCalled()
      unmount()
    })

    it('syncNow 的 push 丟出未預期錯誤：不往外拋，仍繼續 pull', async () => {
      const stack = buildStack()
      await stack.createOfflineRecord({ ...INPUT, name: '待推送' })
      mocks.sync.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
      mocks.create.mockRejectedValue(
        new AppError({ message: '伺服器錯誤', code: 'UNKNOWN', status: 500, handled: true }),
      )
      const { state, unmount } = mountSync(stack)
      await flushPromises()
      grantModule()
      mocks.sync.mockClear()

      await expect(state.syncNow()).resolves.toBeUndefined()

      expect(mocks.sync).toHaveBeenCalled()
      expect(useServerAvailabilityStore().isServerAvailable).toBe(true)
      unmount()
    })

    it('沒有模組權限時 syncNow 不推送也不拉取', async () => {
      const stack = buildStack()
      const { state, unmount } = mountSync(stack)
      await flushPromises()
      mocks.sync.mockClear()
      useAuthStore().mergeSessionUser({ active_modules: [] })

      await state.syncNow()

      expect(mocks.sync).not.toHaveBeenCalled()
      unmount()
    })

    it('searchOffline／listOffline／createOffline／updateOffline 與 stack 對應函式結果一致', async () => {
      const stack = buildStack()
      const { state, unmount } = mountSync(stack)
      await flushPromises()

      const created = await state.createOffline({ ...INPUT, name: '雞胸肉' })
      expect(created.syncStatus).toBe('pending_create')
      await stack.createOfflineRecord({ ...INPUT, name: '白飯' })

      expect((await state.listOffline()).length).toBe(2)
      expect((await state.searchOffline('雞胸')).map((r) => r.name)).toEqual(['雞胸肉'])

      await state.updateOffline(created.clientUuid, { calories: 165 })
      expect((await offlineDb.foodCatalogMirror.get(created.clientUuid))?.calories).toBe(165)

      unmount()
    })

    it('listOfflineByServerIds 依 serverId 索引查詢，不做全表掃描', async () => {
      const stack = buildStack()
      mocks.sync.mockResolvedValueOnce({
        result: true,
        data: {
          items: [
            syncItem({ client_uuid: 'c-1', id: 1 }),
            syncItem({ client_uuid: 'c-2', id: 2 }),
            syncItem({ client_uuid: 'c-3', id: 3 }),
          ],
        },
      })
      await stack.syncFromServer()
      const { state, unmount } = mountSync(stack)
      await flushPromises()

      expect((await state.listOfflineByServerIds([])).length).toBe(0)

      const result = await state.listOfflineByServerIds([1, 3])
      expect(result.map((r) => r.serverId).sort()).toEqual([1, 3])

      unmount()
    })
  })
})
