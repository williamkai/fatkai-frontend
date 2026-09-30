import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { offlineDb } from '@/offline/storage/db'
import { createOfflineExercise } from './mirrorRepository'
import { pushAllPendingExercises, pushExerciseDraft, resolveExerciseServerId } from './pushQueue'
import type { ExerciseCatalogMirrorRecord, OfflineExerciseInput } from './types'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
}))

vi.mock('../api', () => ({
  exerciseAPI: {
    create: mocks.create,
  },
}))

const INPUT: OfflineExerciseInput = {
  name: '自訂弓箭步',
  part: '腿',
  exerciseType: null,
  description: null,
}

function syncedRow(
  overrides: Partial<ExerciseCatalogMirrorRecord> = {},
): ExerciseCatalogMirrorRecord {
  return {
    clientUuid: 'c-synced',
    serverId: 20,
    name: '臥推',
    part: '胸',
    exerciseType: '槓鈴',
    description: null,
    isPublic: true,
    creatorId: null,
    parentId: null,
    imageUrl: null,
    syncStatus: 'synced',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('exercise-library pushQueue', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.exerciseCatalogMirror.clear()
  })

  describe('pushExerciseDraft', () => {
    it('非 pending_create 狀態直接 skip，不呼叫 API', async () => {
      const outcome = await pushExerciseDraft(syncedRow())
      expect(outcome).toBe('skip')
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('成功推送後原地標成 synced，帶入伺服器 id', async () => {
      mocks.create.mockResolvedValue({
        result: true,
        data: { id: 99, is_public: true, parent_id: null, updated_at: '2026-02-01T00:00:00Z' },
      })
      const draft = await createOfflineExercise(INPUT)

      const outcome = await pushExerciseDraft(draft)

      expect(outcome).toBe('ok')
      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: '自訂弓箭步', client_uuid: draft.clientUuid }),
      )
      const stored = await offlineDb.exerciseCatalogMirror.get(draft.clientUuid)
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
      const draft = await createOfflineExercise(INPUT)

      const outcome = await pushExerciseDraft(draft)

      expect(outcome).toBe('ok')
      const stored = await offlineDb.exerciseCatalogMirror.get(draft.clientUuid)
      expect(stored?.serverId).toBe(100)
      expect(stored?.isPublic).toBe(false)
      expect(stored?.parentId).toBe(10)
    })

    it('result:false 時回傳 skip，不拋例外', async () => {
      mocks.create.mockResolvedValue({ result: false, data: null })
      const draft = await createOfflineExercise(INPUT)

      expect(await pushExerciseDraft(draft)).toBe('skip')
    })

    it('status 0（斷線）回傳 network-down', async () => {
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
      )
      const draft = await createOfflineExercise(INPUT)

      expect(await pushExerciseDraft(draft)).toBe('network-down')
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
      const draft = await createOfflineExercise(INPUT)

      expect(await pushExerciseDraft(draft)).toBe('skip')
      expect((await offlineDb.exerciseCatalogMirror.get(draft.clientUuid))?.syncStatus).toBe(
        'blocked',
      )
    })

    it('409 標記 conflict 並回傳 skip', async () => {
      mocks.create.mockRejectedValueOnce(
        new AppError({ message: '已有相同項目', code: 'RES_CONFLICT', status: 409, handled: true }),
      )
      const draft = await createOfflineExercise(INPUT)

      expect(await pushExerciseDraft(draft)).toBe('skip')
      expect((await offlineDb.exerciseCatalogMirror.get(draft.clientUuid))?.syncStatus).toBe(
        'conflict',
      )
    })

    it('L-010：503 MODULE_UNAVAILABLE（模組維護中）不是斷線：草稿保持 pending 並往外拋，不回傳 network-down', async () => {
      const error = new AppError({
        message: '此模組維護中，請稍後再試',
        code: 'MODULE_UNAVAILABLE',
        status: 503,
        handled: true,
      })
      mocks.create.mockRejectedValueOnce(error)
      const draft = await createOfflineExercise(INPUT)

      await expect(pushExerciseDraft(draft)).rejects.toBe(error)
    })

    it('其他未預期錯誤直接往外拋，交由呼叫端處理', async () => {
      const error = new AppError({
        message: '未知錯誤',
        code: 'UNKNOWN',
        status: 500,
        handled: true,
      })
      mocks.create.mockRejectedValueOnce(error)
      const draft = await createOfflineExercise(INPUT)

      await expect(pushExerciseDraft(draft)).rejects.toBe(error)
    })
  })

  describe('resolveExerciseServerId', () => {
    it('已有 serverId（案例 A／已同步）直接回傳，不呼叫 API', async () => {
      const record = syncedRow({ clientUuid: 'c-1', serverId: 20 })
      await offlineDb.exerciseCatalogMirror.put(record)

      expect(await resolveExerciseServerId('c-1')).toBe(20)
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('尚未推送（案例 B）：立即推送一次，成功回傳新 id', async () => {
      mocks.create.mockResolvedValue({
        result: true,
        data: { id: 77, is_public: true, parent_id: null },
      })
      const draft = await createOfflineExercise(INPUT)

      expect(await resolveExerciseServerId(draft.clientUuid)).toBe(77)
    })

    it('推送失敗時回傳 null', async () => {
      mocks.create.mockResolvedValue({ result: false, data: null })
      const draft = await createOfflineExercise(INPUT)

      expect(await resolveExerciseServerId(draft.clientUuid)).toBeNull()
    })

    it('找不到該 clientUuid 時回傳 null', async () => {
      expect(await resolveExerciseServerId('missing')).toBeNull()
    })
  })

  describe('pushAllPendingExercises', () => {
    it('依序推送所有待送出草稿', async () => {
      mocks.create
        .mockResolvedValueOnce({ result: true, data: { id: 1, is_public: true, parent_id: null } })
        .mockResolvedValueOnce({ result: true, data: { id: 2, is_public: true, parent_id: null } })
      const first = await createOfflineExercise({ ...INPUT, name: '第一筆' })
      const second = await createOfflineExercise({ ...INPUT, name: '第二筆' })

      await pushAllPendingExercises()

      expect(mocks.create).toHaveBeenCalledTimes(2)
      expect((await offlineDb.exerciseCatalogMirror.get(first.clientUuid))?.syncStatus).toBe(
        'synced',
      )
      expect((await offlineDb.exerciseCatalogMirror.get(second.clientUuid))?.syncStatus).toBe(
        'synced',
      )
    })

    it('遇到斷線時整批中止，其餘留給下次重試', async () => {
      mocks.create.mockRejectedValue(
        new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
      )
      await createOfflineExercise({ ...INPUT, name: '第一筆' })
      await createOfflineExercise({ ...INPUT, name: '第二筆' })

      await pushAllPendingExercises()

      expect(mocks.create).toHaveBeenCalledTimes(1)
    })
  })
})
