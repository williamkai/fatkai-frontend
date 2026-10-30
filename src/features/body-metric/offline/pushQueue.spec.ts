import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { ActivityLevel } from '@/features/body-metric/types'
import { offlineDb } from '@/offline/storage/db'
import type { CreateBodyMetricData } from '../types'
import { createDraft, deleteDraft, updateDraft } from './mirrorRepository'
import { pushAllPendingBodyMetric, pushBodyMetricDraft } from './pushQueue'
import type { BodyMetricMirrorRecord, OfflineBodyMetricInput } from './types'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('../api', () => ({
  bodyMetricAPI: {
    create: mocks.create,
    update: mocks.update,
    delete: mocks.delete,
  },
}))

const INPUT: OfflineBodyMetricInput = {
  recordDate: '2026-07-31',
  weight: 70,
  height: 175,
  bodyFat: 18,
  activityLevel: ActivityLevel.MODERATE,
}

const SERVER_RESPONSE = {
  id: 1,
  record_date: '2026-07-31',
  weight: 70,
  height: 175,
  body_fat: 18,
  activity_level: ActivityLevel.MODERATE,
  bmr: 1650,
  tdee: 2550,
  goal_type: 'cut',
  calorie_offset: -500,
  target_calories: 2050,
}

function syncedRow(overrides: Partial<BodyMetricMirrorRecord> = {}): BodyMetricMirrorRecord {
  return {
    clientUuid: 'c-synced',
    serverId: 20,
    recordDate: '2026-07-20',
    weight: 68,
    height: 170,
    bodyFat: null,
    activityLevel: ActivityLevel.LIGHT,
    bmr: 1500,
    tdee: 2000,
    targetCalories: 1800,
    goalType: 'maintain',
    calorieOffset: 0,
    syncStatus: 'synced',
    ...overrides,
  }
}

describe('body-metric pushQueue', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.bodyMetricMirror.clear()
  })

  describe('pushBodyMetricDraft', () => {
    it('synced 狀態直接 skip，不呼叫 API', async () => {
      expect(await pushBodyMetricDraft(syncedRow())).toBe('skip')
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('pending_create 成功推送後標成 synced，帶入伺服器計算欄位', async () => {
      mocks.create.mockResolvedValue({ result: true, data: SERVER_RESPONSE })
      const draft = await createDraft(INPUT, null)

      expect(await pushBodyMetricDraft(draft)).toBe('ok')
      const stored = await offlineDb.bodyMetricMirror.get(draft.clientUuid)
      expect(stored?.syncStatus).toBe('synced')
      expect(stored?.serverId).toBe(1)
      expect(stored?.targetCalories).toBe(2050)
    })

    it('離線建立省略 height／activity_level 時，push 成功後套用後端繼承並回傳的權威值', async () => {
      mocks.create.mockResolvedValue({
        result: true,
        data: {
          ...SERVER_RESPONSE,
          weight: 69.5,
          height: 172,
          activity_level: ActivityLevel.LIGHT,
        },
      })
      const draft = await createDraft({ ...INPUT, height: null, activityLevel: null }, null)

      expect(await pushBodyMetricDraft(draft)).toBe('ok')
      const stored = await offlineDb.bodyMetricMirror.get(draft.clientUuid)
      expect(stored).toMatchObject({
        syncStatus: 'synced',
        weight: 69.5,
        height: 172,
        activityLevel: ActivityLevel.LIGHT,
        bodyFat: 18,
      })
    })

    it('推送 pending_create 期間使用者又編輯，成功回應只帶入 serverId，保留較新的本機內容待再送', async () => {
      const draft = await createDraft(INPUT, null)
      mocks.create.mockImplementation(async () => {
        await updateDraft(draft.clientUuid, { ...INPUT, weight: 64 }, null) // 請求在途中的新編輯
        return { result: true, data: SERVER_RESPONSE }
      })

      expect(await pushBodyMetricDraft(draft)).toBe('ok')

      expect(await offlineDb.bodyMetricMirror.get(draft.clientUuid)).toMatchObject({
        serverId: 1,
        weight: 64,
        syncStatus: 'pending_update',
      })
    })

    it('推送 pending_update 期間使用者刪除這筆，回應不把它標回 synced，刪除意圖保留', async () => {
      const synced = syncedRow({ clientUuid: 'c-upd', serverId: 20, localRevision: 2 })
      await offlineDb.bodyMetricMirror.put({ ...synced, syncStatus: 'pending_update' })
      const draft = (await offlineDb.bodyMetricMirror.get('c-upd'))!
      mocks.update.mockImplementation(async () => {
        await deleteDraft('c-upd')
        return { result: true, data: { ...SERVER_RESPONSE, id: 20 } }
      })

      expect(await pushBodyMetricDraft(draft)).toBe('ok')

      expect((await offlineDb.bodyMetricMirror.get('c-upd'))?.syncStatus).toBe('pending_delete')
    })

    it('推送 pending_create 期間使用者刪除這筆從未同步的草稿，補刪伺服器剛建立的孤兒紀錄', async () => {
      const draft = await createDraft(INPUT, null)
      mocks.create.mockImplementation(async () => {
        await deleteDraft(draft.clientUuid)
        return { result: true, data: SERVER_RESPONSE }
      })
      mocks.delete.mockResolvedValue({ result: true, data: true })

      expect(await pushBodyMetricDraft(draft)).toBe('ok')

      expect(mocks.delete).toHaveBeenCalledWith(1)
      expect(await offlineDb.bodyMetricMirror.get(draft.clientUuid)).toBeUndefined()
    })

    it('result:false 回傳 skip，不拋例外', async () => {
      mocks.create.mockResolvedValue({ result: false, data: null })
      const draft = await createDraft(INPUT, null)

      expect(await pushBodyMetricDraft(draft)).toBe('skip')
    })

    it('status 0（斷線）回傳 network-down', async () => {
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
      )
      const draft = await createDraft(INPUT, null)

      expect(await pushBodyMetricDraft(draft)).toBe('network-down')
    })

    it('409 衝突：標記 conflict 並回傳 skip', async () => {
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '已有相同項目', code: 'RES_CONFLICT', status: 409, handled: true }),
      )
      const draft = await createDraft(INPUT, null)

      expect(await pushBodyMetricDraft(draft)).toBe('skip')
      expect((await offlineDb.bodyMetricMirror.get(draft.clientUuid))?.syncStatus).toBe('conflict')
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
      const draft = await createDraft(INPUT, null)

      expect(await pushBodyMetricDraft(draft)).toBe('skip')
      expect((await offlineDb.bodyMetricMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')
    })

    it('pending_delete 遇到 404：視為已被其他裝置刪除，靜默移除並回傳 ok', async () => {
      const row = syncedRow({ clientUuid: 'c-del', syncStatus: 'pending_delete' })
      await offlineDb.bodyMetricMirror.put(row)
      mocks.delete.mockRejectedValueOnce(
        new AppError({ message: 'not found', code: 'RES_NOT_FOUND', status: 404, handled: true }),
      )

      expect(await pushBodyMetricDraft(row)).toBe('ok')
      expect(await offlineDb.bodyMetricMirror.get('c-del')).toBeUndefined()
    })

    it('pending_delete 遇到 422：保留刪除意圖並回傳 skip', async () => {
      const row = syncedRow({ clientUuid: 'c-del-invalid', syncStatus: 'pending_delete' })
      await offlineDb.bodyMetricMirror.put(row)
      mocks.delete.mockRejectedValueOnce(
        new AppError({
          message: '參數驗證失敗',
          code: 'VALIDATION_ERROR',
          status: 422,
          handled: true,
        }),
      )

      expect(await pushBodyMetricDraft(row)).toBe('skip')
      expect((await offlineDb.bodyMetricMirror.get(row.clientUuid))?.syncStatus).toBe(
        'pending_delete',
      )
    })

    it('pending_delete 收到 2xx＋result:false：不刪本機紀錄，保留刪除意圖並回傳 skip', async () => {
      const row = syncedRow({ clientUuid: 'c-del-invalid', syncStatus: 'pending_delete' })
      await offlineDb.bodyMetricMirror.put(row)
      mocks.delete.mockResolvedValueOnce({ result: false, message: '後端拒絕刪除', data: null })

      expect(await pushBodyMetricDraft(row)).toBe('skip')
      expect((await offlineDb.bodyMetricMirror.get(row.clientUuid))?.syncStatus).toBe(
        'pending_delete',
      )
    })

    it('503 MODULE_UNAVAILABLE（模組維護中）不是斷線：草稿保持 pending 並往外拋，不回傳 network-down', async () => {
      const error = new AppError({
        message: '此模組維護中，請稍後再試',
        code: 'MODULE_UNAVAILABLE',
        status: 503,
        handled: true,
      })
      mocks.create.mockRejectedValueOnce(error)
      const draft = await createDraft(INPUT, null)

      await expect(pushBodyMetricDraft(draft)).rejects.toBe(error)
      expect((await offlineDb.bodyMetricMirror.get(draft.clientUuid))?.syncStatus).toBe(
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
      const draft = await createDraft(INPUT, null)

      await expect(pushBodyMetricDraft(draft)).rejects.toBe(error)
    })
  })

  describe('pushAllPendingBodyMetric', () => {
    it('依序推送所有待送出草稿，回傳 networkDown: false', async () => {
      mocks.create
        .mockResolvedValueOnce({ result: true, data: { ...SERVER_RESPONSE, id: 1 } })
        .mockResolvedValueOnce({ result: true, data: { ...SERVER_RESPONSE, id: 2 } })
      const first = await createDraft({ ...INPUT, recordDate: '2026-07-29' }, null)
      const second = await createDraft({ ...INPUT, recordDate: '2026-07-30' }, null)

      const result = await pushAllPendingBodyMetric()

      expect(result).toEqual({ networkDown: false, undelivered: 0 })
      expect(mocks.create).toHaveBeenCalledTimes(2)
      expect((await offlineDb.bodyMetricMirror.get(first.clientUuid))?.syncStatus).toBe('synced')
      expect((await offlineDb.bodyMetricMirror.get(second.clientUuid))?.syncStatus).toBe('synced')
    })

    it('遇到斷線時整批中止，回傳 networkDown: true，其餘留給下次重試', async () => {
      mocks.create.mockRejectedValue(
        new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
      )
      await createDraft({ ...INPUT, recordDate: '2026-07-29' }, null)
      await createDraft({ ...INPUT, recordDate: '2026-07-30' }, null)

      const result = await pushAllPendingBodyMetric()

      expect(result).toEqual({ networkDown: true, undelivered: 0 })
      expect(mocks.create).toHaveBeenCalledTimes(1)
    })

    it('409 衝突的草稿計入 undelivered，仍繼續推送其他草稿', async () => {
      const conflicted = await createDraft({ ...INPUT, recordDate: '2026-07-27' }, null)
      const valid = await createDraft({ ...INPUT, recordDate: '2026-07-28' }, null)
      mocks.create.mockImplementation((payload: CreateBodyMetricData) =>
        payload.record_date === conflicted.recordDate
          ? Promise.reject(
              new AppError({
                message: '已有相同項目',
                code: 'RES_CONFLICT',
                status: 409,
                handled: true,
              }),
            )
          : Promise.resolve({ result: true, data: { ...SERVER_RESPONSE, id: 2 } }),
      )

      const result = await pushAllPendingBodyMetric()

      expect(result).toEqual({ networkDown: false, undelivered: 1 })
      expect((await offlineDb.bodyMetricMirror.get(conflicted.clientUuid))?.syncStatus).toBe(
        'conflict',
      )
      expect((await offlineDb.bodyMetricMirror.get(valid.clientUuid))?.syncStatus).toBe('synced')
    })

    it.each([400, 422] as const)('%i 草稿標成 blocked 後仍繼續推送其他草稿', async (status) => {
      const rejected = await createDraft({ ...INPUT, recordDate: '2026-07-27' }, null)
      const valid = await createDraft({ ...INPUT, recordDate: '2026-07-28' }, null)
      mocks.create.mockImplementation((payload: CreateBodyMetricData) => {
        if (payload.record_date === rejected.recordDate) {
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

      const result = await pushAllPendingBodyMetric()

      expect(result).toEqual({ networkDown: false, undelivered: 1 })
      expect(mocks.create).toHaveBeenCalledTimes(2)
      expect((await offlineDb.bodyMetricMirror.get(rejected.clientUuid))?.syncStatus).toBe(
        'blocked',
      )
      expect((await offlineDb.bodyMetricMirror.get(valid.clientUuid))?.syncStatus).toBe('synced')
    })

    it('單筆未預期錯誤不擋後面的草稿，該筆維持 pending，迴圈結束後丟出第一個錯誤', async () => {
      const failing = await createDraft({ ...INPUT, recordDate: '2026-07-27' }, null)
      const later = await createDraft({ ...INPUT, recordDate: '2026-07-28' }, null)
      const boom = new AppError({
        message: '伺服器錯誤',
        code: 'UNKNOWN',
        status: 500,
        handled: true,
      })
      mocks.create.mockImplementation((payload: CreateBodyMetricData) =>
        payload.record_date === failing.recordDate
          ? Promise.reject(boom)
          : Promise.resolve({ result: true, data: { ...SERVER_RESPONSE, id: 2 } }),
      )

      await expect(pushAllPendingBodyMetric()).rejects.toBe(boom)

      expect(mocks.create).toHaveBeenCalledTimes(2)
      expect((await offlineDb.bodyMetricMirror.get(failing.clientUuid))?.syncStatus).toBe(
        'pending_create',
      )
      expect((await offlineDb.bodyMetricMirror.get(later.clientUuid))?.syncStatus).toBe('synced')
    })

    it('沒有待送出草稿時不呼叫任何 API', async () => {
      const result = await pushAllPendingBodyMetric()

      expect(result).toEqual({ networkDown: false, undelivered: 0 })
      expect(mocks.create).not.toHaveBeenCalled()
    })
  })
})
