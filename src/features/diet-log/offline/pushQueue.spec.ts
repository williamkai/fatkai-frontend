import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { offlineDb } from '@/offline/storage/db'
import type { CreateDietLogData } from '../types'
import { createDraft, deleteDraft, updateDraft } from './mirrorRepository'
import { pushAllPendingDietLogs, pushDietLogDraft } from './pushQueue'
import type { DietLogMirrorRecord, OfflineDietLogInput } from './types'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  resolveFoodServerId: vi.fn(),
}))

vi.mock('../api', () => ({
  dietLogAPI: {
    create: mocks.create,
    update: mocks.update,
    delete: mocks.delete,
  },
}))

vi.mock('@/features/food-library/offline/pushQueue', () => ({
  resolveFoodServerId: mocks.resolveFoodServerId,
}))

const INPUT: OfflineDietLogInput = {
  recordAt: '2026-07-25T04:00:00Z',
  mealType: 'breakfast',
  servingCount: 1,
  foodServerId: 3,
  foodClientUuid: null,
  snapshotFoodName: '雞胸肉',
  snapshotBrand: null,
  snapshotUnit: '份',
  loggedCalories: 165,
  loggedProtein: 31,
  loggedFat: 3.6,
  loggedCarbs: 0,
  loggedSodium: 74,
}

const SERVER_RESPONSE = {
  id: 1,
  food_item_id: 3,
  snapshot_food_name: '雞胸肉',
  snapshot_brand: null,
  snapshot_unit: '份',
  logged_calories: 165,
  logged_protein: 31,
  logged_fat: 3.6,
  logged_carbs: 0,
  logged_sodium: 74,
}

function syncedRow(overrides: Partial<DietLogMirrorRecord> = {}): DietLogMirrorRecord {
  return {
    clientUuid: 'c-synced',
    serverId: 20,
    ...INPUT,
    syncStatus: 'synced',
    ...overrides,
  }
}

describe('diet-log pushQueue', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.dietLogMirror.clear()
  })

  describe('pushDietLogDraft', () => {
    it('synced 狀態直接 skip，不呼叫 API', async () => {
      expect(await pushDietLogDraft(syncedRow())).toBe('skip')
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('案例 A（foodServerId 已有值）成功推送後標成 synced', async () => {
      mocks.create.mockResolvedValue({ result: true, data: SERVER_RESPONSE })
      const draft = await createDraft(INPUT)

      expect(await pushDietLogDraft(draft)).toBe('ok')
      expect(mocks.resolveFoodServerId).not.toHaveBeenCalled()
      const stored = await offlineDb.dietLogMirror.get(draft.clientUuid)
      expect(stored?.syncStatus).toBe('synced')
      expect(stored?.serverId).toBe(1)
    })

    it('推送 pending_create 期間使用者又改份數，成功回應只帶入身分欄位，保留較新的份數待再送', async () => {
      const draft = await createDraft(INPUT)
      mocks.create.mockImplementation(async () => {
        await updateDraft(draft.clientUuid, {
          recordAt: INPUT.recordAt,
          mealType: INPUT.mealType,
          servingCount: 4,
        })
        return { result: true, data: SERVER_RESPONSE }
      })

      expect(await pushDietLogDraft(draft)).toBe('ok')

      expect(await offlineDb.dietLogMirror.get(draft.clientUuid)).toMatchObject({
        serverId: 1,
        servingCount: 4,
        syncStatus: 'pending_update',
      })
    })

    it('推送 pending_create 期間使用者刪除這筆從未同步的草稿，補刪伺服器剛建立的孤兒紀錄', async () => {
      const draft = await createDraft(INPUT)
      mocks.create.mockImplementation(async () => {
        await deleteDraft(draft.clientUuid)
        return { result: true, data: SERVER_RESPONSE }
      })
      mocks.delete.mockResolvedValue({ result: true, data: true })

      expect(await pushDietLogDraft(draft)).toBe('ok')

      expect(mocks.delete).toHaveBeenCalledWith(1)
      expect(await offlineDb.dietLogMirror.get(draft.clientUuid)).toBeUndefined()
    })

    it('案例 B（foodClientUuid 尚未推送）：先解析食物 serverId 再建立', async () => {
      mocks.resolveFoodServerId.mockResolvedValue(99)
      mocks.create.mockResolvedValue({
        result: true,
        data: { ...SERVER_RESPONSE, food_item_id: 99 },
      })
      const draft = await createDraft({ ...INPUT, foodServerId: null, foodClientUuid: 'food-c1' })

      expect(await pushDietLogDraft(draft)).toBe('ok')
      expect(mocks.resolveFoodServerId).toHaveBeenCalledWith('food-c1')
      expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ food_item_id: 99 }))
    })

    it('案例 B 食物解析失敗（回傳 null）：回傳 skip，不呼叫建立 API', async () => {
      mocks.resolveFoodServerId.mockResolvedValue(null)
      const draft = await createDraft({ ...INPUT, foodServerId: null, foodClientUuid: 'food-c1' })

      expect(await pushDietLogDraft(draft)).toBe('skip')
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('案例 B 補推食物時連不上伺服器，回傳 network-down 讓整批中止', async () => {
      mocks.resolveFoodServerId.mockRejectedValue(
        new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
      )
      const draft = await createDraft({ ...INPUT, foodServerId: null, foodClientUuid: 'food-c1' })

      expect(await pushDietLogDraft(draft)).toBe('network-down')
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('result:false 回傳 skip，不拋例外', async () => {
      mocks.create.mockResolvedValue({ result: false, data: null })
      const draft = await createDraft(INPUT)

      expect(await pushDietLogDraft(draft)).toBe('skip')
    })

    it('status 0（斷線）回傳 network-down', async () => {
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
      )
      const draft = await createDraft(INPUT)

      expect(await pushDietLogDraft(draft)).toBe('network-down')
    })

    it('regression：pending_create 遇 404（食物已被刪除）標成 blocked 並回傳 skip，不再拋錯', async () => {
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: 'not found', code: 'RES_NOT_FOUND', status: 404, handled: true }),
      )
      const draft = await createDraft(INPUT)

      expect(await pushDietLogDraft(draft)).toBe('skip')
      expect((await offlineDb.dietLogMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')
    })

    it('403 權限不足：標記 blocked 並回傳 skip', async () => {
      mocks.create.mockRejectedValueOnce(
        new AppError({
          message: '權限不足',
          code: 'AUTH_ACCESS_DENIED',
          status: 403,
          handled: true,
        }),
      )
      const draft = await createDraft(INPUT)

      expect(await pushDietLogDraft(draft)).toBe('skip')
      expect((await offlineDb.dietLogMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')
    })

    it('pending_delete 遇到 422：保留刪除意圖並回傳 skip', async () => {
      const draft = syncedRow({ clientUuid: 'c-delete-invalid', syncStatus: 'pending_delete' })
      await offlineDb.dietLogMirror.put(draft)
      mocks.delete.mockRejectedValueOnce(
        new AppError({
          message: '參數驗證失敗',
          code: 'VALIDATION_ERROR',
          status: 422,
          handled: true,
        }),
      )

      expect(await pushDietLogDraft(draft)).toBe('skip')
      expect((await offlineDb.dietLogMirror.get(draft.clientUuid))?.syncStatus).toBe(
        'pending_delete',
      )
    })

    it('pending_delete 收到 2xx＋result:false：不刪本機紀錄，保留刪除意圖並回傳 skip', async () => {
      const draft = syncedRow({ clientUuid: 'c-delete-invalid', syncStatus: 'pending_delete' })
      await offlineDb.dietLogMirror.put(draft)
      mocks.delete.mockResolvedValueOnce({ result: false, message: '後端拒絕刪除', data: null })

      expect(await pushDietLogDraft(draft)).toBe('skip')
      expect((await offlineDb.dietLogMirror.get(draft.clientUuid))?.syncStatus).toBe(
        'pending_delete',
      )
    })

    it('pending_delete 遇到 404：視為已被其他裝置刪除，靜默移除並回傳 ok', async () => {
      const row = syncedRow({ clientUuid: 'c-del', syncStatus: 'pending_delete' })
      await offlineDb.dietLogMirror.put(row)
      mocks.delete.mockRejectedValueOnce(
        new AppError({ message: 'not found', code: 'RES_NOT_FOUND', status: 404, handled: true }),
      )

      expect(await pushDietLogDraft(row)).toBe('ok')
      expect(await offlineDb.dietLogMirror.get('c-del')).toBeUndefined()
    })

    it('503 MODULE_UNAVAILABLE（模組維護中）不是斷線：草稿保持 pending 並往外拋，不回傳 network-down', async () => {
      const error = new AppError({
        message: '此模組維護中，請稍後再試',
        code: 'MODULE_UNAVAILABLE',
        status: 503,
        handled: true,
      })
      mocks.create.mockRejectedValueOnce(error)
      const draft = await createDraft(INPUT)

      await expect(pushDietLogDraft(draft)).rejects.toBe(error)
      expect((await offlineDb.dietLogMirror.get(draft.clientUuid))?.syncStatus).toBe(
        'pending_create',
      )
    })

    it('其他未預期錯誤直接往外拋，交由呼叫端處理', async () => {
      const error = new AppError({
        message: '未知錯誤',
        code: 'UNKNOWN',
        status: 500,
        handled: true,
      })
      mocks.create.mockRejectedValueOnce(error)
      const draft = await createDraft(INPUT)

      await expect(pushDietLogDraft(draft)).rejects.toBe(error)
    })
  })

  describe('pushAllPendingDietLogs', () => {
    it('依序推送所有待送出草稿，回傳 networkDown: false', async () => {
      mocks.create
        .mockResolvedValueOnce({ result: true, data: { ...SERVER_RESPONSE, id: 1 } })
        .mockResolvedValueOnce({ result: true, data: { ...SERVER_RESPONSE, id: 2 } })
      const first = await createDraft({ ...INPUT, recordAt: '2026-07-25T04:00:00Z' })
      const second = await createDraft({ ...INPUT, recordAt: '2026-07-25T12:00:00Z' })

      const result = await pushAllPendingDietLogs()

      expect(result).toEqual({ networkDown: false, undelivered: 0 })
      expect(mocks.create).toHaveBeenCalledTimes(2)
      expect((await offlineDb.dietLogMirror.get(first.clientUuid))?.syncStatus).toBe('synced')
      expect((await offlineDb.dietLogMirror.get(second.clientUuid))?.syncStatus).toBe('synced')
    })

    it('遇到斷線時整批中止，回傳 networkDown: true，其餘留給下次重試', async () => {
      mocks.create.mockRejectedValue(
        new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
      )
      await createDraft({ ...INPUT, recordAt: '2026-07-25T04:00:00Z' })
      await createDraft({ ...INPUT, recordAt: '2026-07-25T12:00:00Z' })

      const result = await pushAllPendingDietLogs()

      expect(result).toEqual({ networkDown: true, undelivered: 0 })
      expect(mocks.create).toHaveBeenCalledTimes(1)
    })

    it.each([400, 422] as const)('%i 草稿標成 blocked 後仍繼續推送其他草稿', async (status) => {
      const rejected = await createDraft({ ...INPUT, recordAt: '2026-07-25T04:00:00Z' })
      const valid = await createDraft({ ...INPUT, recordAt: '2026-07-25T12:00:00Z' })
      mocks.create.mockImplementation((payload: CreateDietLogData) => {
        if (payload.record_at === rejected.recordAt) {
          return Promise.reject(
            new AppError({
              message: '參數驗證失敗',
              code: status === 400 ? 'BIZ_RULE_VIOLATION' : 'VALIDATION_ERROR',
              status,
              handled: true,
            }),
          )
        }
        return Promise.resolve({ result: true, data: { ...SERVER_RESPONSE, id: 2 } })
      })

      const result = await pushAllPendingDietLogs()

      expect(result).toEqual({ networkDown: false, undelivered: 1 })
      expect(mocks.create).toHaveBeenCalledTimes(2)
      expect((await offlineDb.dietLogMirror.get(rejected.clientUuid))?.syncStatus).toBe('blocked')
      expect((await offlineDb.dietLogMirror.get(valid.clientUuid))?.syncStatus).toBe('synced')
    })

    it('單筆遇到未預期錯誤（500）不擋住後面的草稿，該筆維持 pending 且最後仍丟出錯誤', async () => {
      const failing = await createDraft({ ...INPUT, recordAt: '2026-07-25T04:00:00Z' })
      const valid = await createDraft({ ...INPUT, recordAt: '2026-07-25T12:00:00Z' })
      const error = new AppError({
        message: '伺服器錯誤',
        code: 'INTERNAL_SERVER_ERROR',
        status: 500,
        handled: true,
      })
      mocks.create.mockImplementation((payload: CreateDietLogData) =>
        payload.record_at === failing.recordAt
          ? Promise.reject(error)
          : Promise.resolve({ result: true, data: { ...SERVER_RESPONSE, id: 2 } }),
      )

      await expect(pushAllPendingDietLogs()).rejects.toBe(error)

      expect(mocks.create).toHaveBeenCalledTimes(2)
      expect((await offlineDb.dietLogMirror.get(failing.clientUuid))?.syncStatus).toBe(
        'pending_create',
      )
      expect((await offlineDb.dietLogMirror.get(valid.clientUuid))?.syncStatus).toBe('synced')
    })

    it('沒有待送出草稿時不呼叫任何 API', async () => {
      const result = await pushAllPendingDietLogs()

      expect(result).toEqual({ networkDown: false, undelivered: 0 })
      expect(mocks.create).not.toHaveBeenCalled()
    })
  })
})
