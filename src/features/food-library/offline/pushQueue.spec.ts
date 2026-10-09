import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { offlineDb } from '@/offline/storage/db'
import { createOfflineFood, setStatus, updateLocalFields } from './mirrorRepository'
import { pushAllPendingFood, pushFoodDraft, resolveFoodServerId } from './pushQueue'
import type { FoodCatalogMirrorRecord, OfflineFoodInput } from './types'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
}))

vi.mock('../api', () => ({
  foodItemAPI: {
    create: mocks.create,
  },
}))

const INPUT: OfflineFoodInput = {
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
}

function syncedRow(overrides: Partial<FoodCatalogMirrorRecord> = {}): FoodCatalogMirrorRecord {
  return {
    clientUuid: 'c-synced',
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

describe('food-library pushQueue', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.foodCatalogMirror.clear()
  })

  describe('pushFoodDraft', () => {
    it('非 pending_create 狀態直接 skip，不呼叫 API', async () => {
      const outcome = await pushFoodDraft(syncedRow())
      expect(outcome).toBe('skip')
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('成功推送後原地標成 synced，帶入伺服器 id', async () => {
      mocks.create.mockResolvedValue({
        result: true,
        data: { id: 99, is_public: true, parent_id: null, updated_at: '2026-02-01T00:00:00Z' },
      })
      const draft = await createOfflineFood(INPUT)

      const outcome = await pushFoodDraft(draft)

      expect(outcome).toBe('ok')
      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: '自製便當', client_uuid: draft.clientUuid }),
      )
      const stored = await offlineDb.foodCatalogMirror.get(draft.clientUuid)
      expect(stored?.syncStatus).toBe('synced')
      expect(stored?.serverId).toBe(99)
      expect(stored?.isPublic).toBe(true)
      expect(stored?.parentId).toBeNull()
      expect(stored?.updatedAt).toBe('2026-02-01T00:00:00Z')
    })

    it('建立即分支：伺服器回應是 fork 時，原地寫入 isPublic=false／parentId', async () => {
      mocks.create.mockResolvedValue({
        result: true,
        data: { id: 100, is_public: false, parent_id: 10, updated_at: '2026-02-02T00:00:00Z' },
      })
      const draft = await createOfflineFood(INPUT)

      const outcome = await pushFoodDraft(draft)

      expect(outcome).toBe('ok')
      const stored = await offlineDb.foodCatalogMirror.get(draft.clientUuid)
      expect(stored?.serverId).toBe(100)
      expect(stored?.isPublic).toBe(false)
      expect(stored?.parentId).toBe(10)
    })

    it('result:false 時回傳 skip，不拋例外', async () => {
      mocks.create.mockResolvedValue({ result: false, data: null })
      const draft = await createOfflineFood(INPUT)

      expect(await pushFoodDraft(draft)).toBe('skip')
    })

    it('status 0（斷線）回傳 network-down', async () => {
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
      )
      const draft = await createOfflineFood(INPUT)

      expect(await pushFoodDraft(draft)).toBe('network-down')
    })

    it('403 標記 blocked 並回傳 skip', async () => {
      mocks.create.mockRejectedValueOnce(
        new AppError({
          message: '權限不足',
          code: 'AUTH_ACCESS_DENIED',
          status: 403,
          handled: true,
        }),
      )
      const draft = await createOfflineFood(INPUT)

      expect(await pushFoodDraft(draft)).toBe('skip')
      expect((await offlineDb.foodCatalogMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')
    })

    it('409 標記 conflict 並回傳 skip', async () => {
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '已有相同項目', code: 'RES_CONFLICT', status: 409, handled: true }),
      )
      const draft = await createOfflineFood(INPUT)

      expect(await pushFoodDraft(draft)).toBe('skip')
      expect((await offlineDb.foodCatalogMirror.get(draft.clientUuid))?.syncStatus).toBe('conflict')
    })

    it('400 BIZ_RULE_VIOLATION（廠商或分類在離線期間被停用）標記 conflict，不靜默丟棄', async () => {
      mocks.create.mockRejectedValueOnce(
        new AppError({
          message: '找不到指定的廠商，或該廠商已停用',
          code: 'BIZ_RULE_VIOLATION',
          status: 400,
          handled: true,
        }),
      )
      const draft = await createOfflineFood({
        ...INPUT,
        vendors: [{ id: 9, name: '已停用廠商' }],
      })

      expect(await pushFoodDraft(draft)).toBe('skip')
      const row = await offlineDb.foodCatalogMirror.get(draft.clientUuid)
      expect(row?.syncStatus).toBe('conflict')
      expect(row?.vendors).toEqual([{ id: 9, name: '已停用廠商' }])
    })

    it('push 時帶上廠商、分類、咖啡因、過敏原（未知維持 null，不誤送成空陣列）', async () => {
      mocks.create.mockResolvedValueOnce({
        result: true,
        data: { id: 5, is_public: true, parent_id: null, updated_at: '2026-10-08T00:00:00Z' },
      })
      const draft = await createOfflineFood({
        ...INPUT,
        vendors: [
          { id: 1, name: '全家' },
          { id: 2, name: '7-11' },
        ],
        categoryId: 3,
        caffeine: 80,
      })

      await pushFoodDraft(draft)

      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({
          vendor_ids: [1, 2],
          category_id: 3,
          caffeine: 80,
          allergens: null,
        }),
      )
    })

    it('conflict 草稿在使用者編輯內容後會重新排入推送（例如改掉被停用的廠商）', async () => {
      mocks.create.mockResolvedValue({
        result: true,
        data: { id: 7, is_public: true, parent_id: null, updated_at: '2026-10-08T00:00:00Z' },
      })
      const draft = await createOfflineFood({ ...INPUT, vendors: [{ id: 9, name: '停用廠商' }] })
      await setStatus(draft.clientUuid, 'conflict')

      await pushAllPendingFood()
      expect(mocks.create).not.toHaveBeenCalled()

      await updateLocalFields(draft.clientUuid, { vendors: [] })
      await pushAllPendingFood()

      expect(mocks.create).toHaveBeenCalledTimes(1)
      expect((await offlineDb.foodCatalogMirror.get(draft.clientUuid))?.syncStatus).toBe('synced')
    })

    it('blocked（403 沒權限）草稿編輯內容不會自動重送', async () => {
      const draft = await createOfflineFood(INPUT)
      await setStatus(draft.clientUuid, 'blocked')

      await updateLocalFields(draft.clientUuid, { name: '改名' })
      await pushAllPendingFood()

      expect(mocks.create).not.toHaveBeenCalled()
      expect((await offlineDb.foodCatalogMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')
    })

    it('L-010：503 MODULE_UNAVAILABLE（模組維護中）不是斷線：草稿保持 pending 並往外拋，不回傳 network-down', async () => {
      const error = new AppError({
        message: '此模組維護中，請稍後再試',
        code: 'MODULE_UNAVAILABLE',
        status: 503,
        handled: true,
      })
      mocks.create.mockRejectedValueOnce(error)
      const draft = await createOfflineFood(INPUT)

      await expect(pushFoodDraft(draft)).rejects.toBe(error)
    })

    it('其他未預期錯誤直接往外拋，交由呼叫端處理', async () => {
      const error = new AppError({
        message: '未知錯誤',
        code: 'UNKNOWN',
        status: 500,
        handled: true,
      })
      mocks.create.mockRejectedValueOnce(error)
      const draft = await createOfflineFood(INPUT)

      await expect(pushFoodDraft(draft)).rejects.toBe(error)
    })
  })

  describe('resolveFoodServerId', () => {
    it('已有 serverId（案例 A／已同步）直接回傳，不呼叫 API', async () => {
      const record = syncedRow({ clientUuid: 'c-1', serverId: 20 })
      await offlineDb.foodCatalogMirror.put(record)

      expect(await resolveFoodServerId('c-1')).toBe(20)
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('尚未推送（案例 B）：立即推送一次，成功回傳新 id', async () => {
      mocks.create.mockResolvedValue({ result: true, data: { id: 77 } })
      const draft = await createOfflineFood(INPUT)

      expect(await resolveFoodServerId(draft.clientUuid)).toBe(77)
    })

    it('推送失敗時回傳 null', async () => {
      mocks.create.mockResolvedValue({ result: false, data: null })
      const draft = await createOfflineFood(INPUT)

      expect(await resolveFoodServerId(draft.clientUuid)).toBeNull()
    })

    it('找不到該 clientUuid 時回傳 null', async () => {
      expect(await resolveFoodServerId('missing')).toBeNull()
    })
  })

  describe('pushAllPendingFood', () => {
    it('依序推送所有待送出草稿', async () => {
      mocks.create
        .mockResolvedValueOnce({ result: true, data: { id: 1 } })
        .mockResolvedValueOnce({ result: true, data: { id: 2 } })
      const first = await createOfflineFood({ ...INPUT, name: '第一筆' })
      const second = await createOfflineFood({ ...INPUT, name: '第二筆' })

      await pushAllPendingFood()

      expect(mocks.create).toHaveBeenCalledTimes(2)
      expect((await offlineDb.foodCatalogMirror.get(first.clientUuid))?.syncStatus).toBe('synced')
      expect((await offlineDb.foodCatalogMirror.get(second.clientUuid))?.syncStatus).toBe('synced')
    })

    it('遇到斷線時整批中止，其餘留給下次重試', async () => {
      mocks.create.mockRejectedValue(
        new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
      )
      await createOfflineFood({ ...INPUT, name: '第一筆' })
      await createOfflineFood({ ...INPUT, name: '第二筆' })

      await pushAllPendingFood()

      expect(mocks.create).toHaveBeenCalledTimes(1)
    })
  })
})
