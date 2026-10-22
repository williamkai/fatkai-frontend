import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { CatalogSyncDisabledError } from '@/offline/mirror/catalogSyncDisabledError'
import { SystemModuleCode } from '@/core/types'
import { offlineDb } from '@/offline/storage/db'
import type { CreateWorkoutLogData } from '../types'
import { createDraft, deleteDraft, updateDraft } from './mirrorRepository'
import { getPushNotice } from '@/offline/mirror/pushNotice'
import { pushAllPendingWorkoutLogs, pushWorkoutLogDraft } from './pushQueue'
import type { OfflineWorkoutSessionInput, WorkoutSessionMirrorRecord } from './types'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  resolveExerciseServerId: vi.fn(),
}))

vi.mock('../api', () => ({
  workoutLogAPI: {
    create: mocks.create,
    update: mocks.update,
    delete: mocks.delete,
  },
}))

vi.mock('@/features/exercise-library/offline/pushQueue', () => ({
  resolveExerciseServerId: mocks.resolveExerciseServerId,
}))

const INPUT: OfflineWorkoutSessionInput = {
  title: '腿部訓練',
  note: null,
  startTime: '2026-07-25T04:00:00Z',
  endTime: '2026-07-25T05:00:00Z',
  sets: [
    {
      exerciseServerId: 3,
      exerciseClientUuid: null,
      exerciseName: '深蹲',
      exercisePart: '腿',
      weight: 60,
      reps: 8,
      rpe: 8,
      restSeconds: 90,
    },
  ],
}

const SERVER_RESPONSE = {
  id: 1,
  title: '腿部訓練',
  note: null,
  start_time: '2026-07-25T04:00:00Z',
  end_time: '2026-07-25T05:00:00Z',
  sets: [
    {
      exercise_id: 3,
      exercise_name: '深蹲',
      exercise_part: '腿',
      weight: 60,
      reps: 8,
      rpe: 8,
      rest_seconds: 90,
    },
  ],
}

function syncedRow(
  overrides: Partial<WorkoutSessionMirrorRecord> = {},
): WorkoutSessionMirrorRecord {
  return {
    clientUuid: 'c-synced',
    serverId: 20,
    ...INPUT,
    syncStatus: 'synced',
    ...overrides,
  }
}

describe('workout-log pushQueue', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.workoutSessionMirror.clear()
  })

  describe('pushWorkoutLogDraft', () => {
    it('synced 狀態直接 skip，不呼叫 API', async () => {
      expect(await pushWorkoutLogDraft(syncedRow())).toBe('skip')
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('案例 A（exerciseServerId 已有值）成功推送後標成 synced', async () => {
      mocks.create.mockResolvedValue({ result: true, data: SERVER_RESPONSE })
      const draft = await createDraft(INPUT)

      expect(await pushWorkoutLogDraft(draft)).toBe('ok')
      expect(mocks.resolveExerciseServerId).not.toHaveBeenCalled()
      const stored = await offlineDb.workoutSessionMirror.get(draft.clientUuid)
      expect(stored?.syncStatus).toBe('synced')
      expect(stored?.serverId).toBe(1)
    })

    it('L-047：離線草稿存有 RPE 0（後端限 1–10）推送前改成 null，避免 422', async () => {
      mocks.create.mockResolvedValue({ result: true, data: SERVER_RESPONSE })
      const draft = await createDraft({ ...INPUT, sets: [{ ...INPUT.sets[0]!, rpe: 0 }] })

      expect(await pushWorkoutLogDraft(draft)).toBe('ok')
      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({ sets: [expect.objectContaining({ rpe: null })] }),
      )
    })

    it('M-003：推送 pending_create 期間使用者又改標題，成功回應只帶入 serverId，保留較新內容待再送', async () => {
      const draft = await createDraft(INPUT)
      mocks.create.mockImplementation(async () => {
        await updateDraft(draft.clientUuid, { ...INPUT, title: '推送中的新標題' })
        return { result: true, data: SERVER_RESPONSE }
      })

      expect(await pushWorkoutLogDraft(draft)).toBe('ok')

      expect(await offlineDb.workoutSessionMirror.get(draft.clientUuid)).toMatchObject({
        serverId: 1,
        title: '推送中的新標題',
        syncStatus: 'pending_update',
      })
    })

    it('M-003：推送 pending_create 期間使用者刪除這筆從未同步的草稿，補刪伺服器剛建立的孤兒場次', async () => {
      const draft = await createDraft(INPUT)
      mocks.create.mockImplementation(async () => {
        await deleteDraft(draft.clientUuid)
        return { result: true, data: SERVER_RESPONSE }
      })
      mocks.delete.mockResolvedValue({ result: true, data: true })

      expect(await pushWorkoutLogDraft(draft)).toBe('ok')

      expect(mocks.delete).toHaveBeenCalledWith(1)
      expect(await offlineDb.workoutSessionMirror.get(draft.clientUuid)).toBeUndefined()
    })

    it('案例 B（exerciseClientUuid 尚未推送）：先解析動作 serverId 再建立', async () => {
      mocks.resolveExerciseServerId.mockResolvedValue(99)
      mocks.create.mockResolvedValue({
        result: true,
        data: { ...SERVER_RESPONSE, sets: [{ ...SERVER_RESPONSE.sets[0], exercise_id: 99 }] },
      })
      const draft = await createDraft({
        ...INPUT,
        sets: [{ ...INPUT.sets[0]!, exerciseServerId: null, exerciseClientUuid: 'ex-c1' }],
      })

      expect(await pushWorkoutLogDraft(draft)).toBe('ok')
      expect(mocks.resolveExerciseServerId).toHaveBeenCalledWith('ex-c1')
      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({ sets: [expect.objectContaining({ exercise_id: 99 })] }),
      )
    })

    it('案例 B 動作解析失敗（回傳 null）：整包放棄，回傳 skip，不呼叫建立 API', async () => {
      mocks.resolveExerciseServerId.mockResolvedValue(null)
      const draft = await createDraft({
        ...INPUT,
        sets: [{ ...INPUT.sets[0]!, exerciseServerId: null, exerciseClientUuid: 'ex-c1' }],
      })

      expect(await pushWorkoutLogDraft(draft)).toBe('skip')
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('S30：組內動作的 server id 與 clientUuid 皆空：標成 blocked，不呼叫建立 API，也不再停在待同步', async () => {
      const draft = await createDraft({
        ...INPUT,
        sets: [{ ...INPUT.sets[0]!, exerciseServerId: null, exerciseClientUuid: null }],
      })

      expect(await pushWorkoutLogDraft(draft)).toBe('skip')

      expect(mocks.create).not.toHaveBeenCalled()
      expect(mocks.resolveExerciseServerId).not.toHaveBeenCalled()
      expect((await offlineDb.workoutSessionMirror.get(draft.clientUuid))?.syncStatus).toBe(
        'blocked',
      )
    })

    it('M-030：依賴的自訂動作尚未同步且動作庫同步已關閉：不建立訓練、不上傳動作，草稿維持待同步', async () => {
      mocks.resolveExerciseServerId.mockRejectedValue(
        new CatalogSyncDisabledError(SystemModuleCode.EXERCISE_LIB, '自訂深蹲'),
      )
      const draft = await createDraft({
        ...INPUT,
        sets: [{ ...INPUT.sets[0]!, exerciseServerId: null, exerciseClientUuid: 'ex-c1' }],
      })

      expect(await pushWorkoutLogDraft(draft)).toBe('skip')

      expect(mocks.create).not.toHaveBeenCalled()
      expect((await offlineDb.workoutSessionMirror.get(draft.clientUuid))?.syncStatus).toBe(
        'pending_create',
      )
    })

    it('FE-L-SYNC-02：案例 B 補推動作時連不上伺服器，回傳 network-down 讓整批中止', async () => {
      mocks.resolveExerciseServerId.mockRejectedValue(
        new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
      )
      const draft = await createDraft({
        ...INPUT,
        sets: [{ ...INPUT.sets[0]!, exerciseServerId: null, exerciseClientUuid: 'ex-c1' }],
      })

      expect(await pushWorkoutLogDraft(draft)).toBe('network-down')
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('result:false 回傳 skip，不拋例外', async () => {
      mocks.create.mockResolvedValue({ result: false, data: null })
      const draft = await createDraft(INPUT)

      expect(await pushWorkoutLogDraft(draft)).toBe('skip')
    })

    it('status 0（斷線）回傳 network-down', async () => {
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
      )
      const draft = await createDraft(INPUT)

      expect(await pushWorkoutLogDraft(draft)).toBe('network-down')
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

      expect(await pushWorkoutLogDraft(draft)).toBe('skip')
      expect((await offlineDb.workoutSessionMirror.get(draft.clientUuid))?.syncStatus).toBe(
        'blocked',
      )
    })

    it('pending_delete 遇到 422：保留刪除意圖並回傳 skip', async () => {
      const row = syncedRow({ clientUuid: 'c-del-invalid', syncStatus: 'pending_delete' })
      await offlineDb.workoutSessionMirror.put(row)
      mocks.delete.mockRejectedValueOnce(
        new AppError({
          message: '參數驗證失敗',
          code: 'VALIDATION_ERROR',
          status: 422,
          handled: true,
        }),
      )

      expect(await pushWorkoutLogDraft(row)).toBe('skip')
      expect((await offlineDb.workoutSessionMirror.get(row.clientUuid))?.syncStatus).toBe(
        'pending_delete',
      )
    })

    it('pending_delete 收到 2xx＋result:false：不刪本機紀錄，保留刪除意圖並回傳 skip（X-OPT-01）', async () => {
      const row = syncedRow({ clientUuid: 'c-del-invalid', syncStatus: 'pending_delete' })
      await offlineDb.workoutSessionMirror.put(row)
      mocks.delete.mockResolvedValueOnce({ result: false, message: '後端拒絕刪除', data: null })

      expect(await pushWorkoutLogDraft(row)).toBe('skip')
      expect((await offlineDb.workoutSessionMirror.get(row.clientUuid))?.syncStatus).toBe(
        'pending_delete',
      )
    })

    it('pending_delete 遇到 404：視為已被其他裝置刪除，靜默移除並回傳 ok', async () => {
      const row = syncedRow({ clientUuid: 'c-del', syncStatus: 'pending_delete' })
      await offlineDb.workoutSessionMirror.put(row)
      mocks.delete.mockRejectedValueOnce(
        new AppError({ message: 'not found', code: 'RES_NOT_FOUND', status: 404, handled: true }),
      )

      expect(await pushWorkoutLogDraft(row)).toBe('ok')
      expect(await offlineDb.workoutSessionMirror.get('c-del')).toBeUndefined()
    })

    it('L-010：503 MODULE_UNAVAILABLE（模組維護中）不是斷線：草稿保持 pending 並往外拋，不回傳 network-down', async () => {
      const error = new AppError({
        message: '此模組維護中，請稍後再試',
        code: 'MODULE_UNAVAILABLE',
        status: 503,
        handled: true,
      })
      mocks.create.mockRejectedValueOnce(error)
      const draft = await createDraft(INPUT)

      await expect(pushWorkoutLogDraft(draft)).rejects.toBe(error)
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

      await expect(pushWorkoutLogDraft(draft)).rejects.toBe(error)
    })
  })

  describe('pushAllPendingWorkoutLogs', () => {
    it('依序推送所有待送出草稿，回傳 networkDown: false', async () => {
      mocks.create
        .mockResolvedValueOnce({ result: true, data: { ...SERVER_RESPONSE, id: 1 } })
        .mockResolvedValueOnce({ result: true, data: { ...SERVER_RESPONSE, id: 2 } })
      const first = await createDraft({ ...INPUT, title: '第一場' })
      const second = await createDraft({ ...INPUT, title: '第二場' })

      const result = await pushAllPendingWorkoutLogs()

      expect(result).toEqual({ networkDown: false })
      expect(mocks.create).toHaveBeenCalledTimes(2)
      expect((await offlineDb.workoutSessionMirror.get(first.clientUuid))?.syncStatus).toBe(
        'synced',
      )
      expect((await offlineDb.workoutSessionMirror.get(second.clientUuid))?.syncStatus).toBe(
        'synced',
      )
    })

    it('遇到斷線時整批中止，回傳 networkDown: true，其餘留給下次重試', async () => {
      mocks.create.mockRejectedValue(
        new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
      )
      await createDraft({ ...INPUT, title: '第一場' })
      await createDraft({ ...INPUT, title: '第二場' })

      const result = await pushAllPendingWorkoutLogs()

      expect(result).toEqual({ networkDown: true })
      expect(mocks.create).toHaveBeenCalledTimes(1)
    })

    it.each([400, 409, 422] as const)(
      '%i 草稿標成 blocked 後仍繼續推送其他草稿',
      async (status) => {
        const rejected = await createDraft({ ...INPUT, title: '驗證失敗的場次' })
        const valid = await createDraft({ ...INPUT, title: '有效的場次' })
        mocks.create.mockImplementation((payload: CreateWorkoutLogData) => {
          if (payload.title === rejected.title) {
            return Promise.reject(
              new AppError({
                message: '參數驗證失敗',
                code: { 400: 'BIZ_RULE_VIOLATION', 409: 'RES_CONFLICT', 422: 'VALIDATION_ERROR' }[
                  status
                ],
                status,
                handled: true,
              }),
            )
          }
          return Promise.resolve({ result: true, data: { ...SERVER_RESPONSE, id: 2 } })
        })

        const result = await pushAllPendingWorkoutLogs()

        expect(result).toEqual({ networkDown: false })
        expect(mocks.create).toHaveBeenCalledTimes(2)
        expect((await offlineDb.workoutSessionMirror.get(rejected.clientUuid))?.syncStatus).toBe(
          'blocked',
        )
        expect((await offlineDb.workoutSessionMirror.get(valid.clientUuid))?.syncStatus).toBe(
          'synced',
        )
      },
    )

    it('M-030：有訓練被未同步動作擋下時，回傳 notice 供手動同步提示，其餘草稿照常推送', async () => {
      mocks.resolveExerciseServerId.mockRejectedValue(
        new CatalogSyncDisabledError(SystemModuleCode.EXERCISE_LIB, '自訂深蹲'),
      )
      mocks.create.mockResolvedValue({ result: true, data: SERVER_RESPONSE })
      await createDraft({
        ...INPUT,
        sets: [{ ...INPUT.sets[0]!, exerciseServerId: null, exerciseClientUuid: 'ex-c1' }],
      })
      const okDraft = await createDraft(INPUT)

      const result = await pushAllPendingWorkoutLogs()

      expect(result.networkDown).toBe(false)
      expect(result.notice).toContain('「自訂深蹲」')
      expect(result.notice).toContain('動作庫同步')
      expect((await offlineDb.workoutSessionMirror.get(okDraft.clientUuid))?.syncStatus).toBe(
        'synced',
      )
    })

    it('F-C06：單筆未預期錯誤不擋後面的草稿，該筆維持 pending，迴圈結束後丟出第一個錯誤', async () => {
      const failing = await createDraft({ ...INPUT, title: '會失敗' })
      const later = await createDraft({ ...INPUT, title: '後面的場次' })
      const boom = new AppError({ message: '伺服器錯誤', code: 'UNKNOWN', status: 500, handled: true })
      mocks.create.mockImplementation((payload: CreateWorkoutLogData) =>
        payload.title === failing.title
          ? Promise.reject(boom)
          : Promise.resolve({ result: true, data: { ...SERVER_RESPONSE, id: 2 } }),
      )

      await expect(pushAllPendingWorkoutLogs()).rejects.toBe(boom)

      expect(mocks.create).toHaveBeenCalledTimes(2)
      expect((await offlineDb.workoutSessionMirror.get(failing.clientUuid))?.syncStatus).toBe(
        'pending_create',
      )
      expect((await offlineDb.workoutSessionMirror.get(later.clientUuid))?.syncStatus).toBe(
        'synced',
      )
    })

    it('F-C06：有未預期錯誤時，動作庫同步關閉的 notice 仍掛在丟出的錯誤上', async () => {
      mocks.resolveExerciseServerId.mockRejectedValue(
        new CatalogSyncDisabledError(SystemModuleCode.EXERCISE_LIB, '自訂深蹲'),
      )
      const boom = new AppError({ message: '伺服器錯誤', code: 'UNKNOWN', status: 500, handled: true })
      mocks.create.mockRejectedValue(boom)
      await createDraft({
        ...INPUT,
        sets: [{ ...INPUT.sets[0]!, exerciseServerId: null, exerciseClientUuid: 'ex-c1' }],
      })
      await createDraft(INPUT)

      await expect(pushAllPendingWorkoutLogs()).rejects.toBe(boom)

      expect(getPushNotice(boom)).toContain('「自訂深蹲」')
    })

    it('F-C06：pending_create 遇 404（動作已被刪除）標成 blocked，不擋後面的草稿', async () => {
      const rejected = await createDraft({ ...INPUT, title: '引用已刪動作' })
      const valid = await createDraft({ ...INPUT, title: '正常場次' })
      mocks.create.mockImplementation((payload: CreateWorkoutLogData) =>
        payload.title === rejected.title
          ? Promise.reject(
              new AppError({ message: '找不到動作', code: 'RES_NOT_FOUND', status: 404, handled: true }),
            )
          : Promise.resolve({ result: true, data: { ...SERVER_RESPONSE, id: 2 } }),
      )

      const result = await pushAllPendingWorkoutLogs()

      expect(result).toEqual({ networkDown: false })
      expect((await offlineDb.workoutSessionMirror.get(rejected.clientUuid))?.syncStatus).toBe(
        'blocked',
      )
      expect((await offlineDb.workoutSessionMirror.get(valid.clientUuid))?.syncStatus).toBe(
        'synced',
      )
    })

    it('沒有待送出草稿時不呼叫任何 API', async () => {
      const result = await pushAllPendingWorkoutLogs()

      expect(result).toEqual({ networkDown: false })
      expect(mocks.create).not.toHaveBeenCalled()
    })
  })
})
