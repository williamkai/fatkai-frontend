import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { offlineDb } from '@/offline/storage/db'
import { SyncIncompleteError } from '@/offline/sync/pullSyncCursor'
import type { WorkoutLogSyncItem } from '../types'
import { syncFromServer } from './pullSync'

const mocks = vi.hoisted(() => ({
  sync: vi.fn(),
}))

vi.mock('../api', () => ({
  workoutLogAPI: {
    sync: mocks.sync,
  },
}))

function syncItem(overrides: Partial<WorkoutLogSyncItem> = {}): WorkoutLogSyncItem {
  return {
    id: 1,
    client_uuid: 'c-1',
    user_id: 1,
    title: '腿部訓練',
    note: null,
    start_time: '2026-07-25T04:00:00Z',
    end_time: '2026-07-25T05:00:00Z',
    total_volume: 480,
    duration_minutes: 60,
    sets: [
      {
        id: 10,
        session_id: 1,
        exercise_id: 3,
        set_order: 0,
        weight: 60,
        reps: 8,
        rpe: 8,
        rest_seconds: 90,
        exercise_name: '深蹲',
        exercise_part: '腿',
      },
    ],
    updated_at: '2026-07-25T05:00:00Z',
    deleted_at: null,
    ...overrides,
  }
}

function pageResponse(items: WorkoutLogSyncItem[], overrides: Record<string, unknown> = {}) {
  return {
    result: true,
    data: { items, total: items.length, page: 1, per_page: 100, total_pages: 1, ...overrides },
  }
}

describe('workout-log syncFromServer', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.workoutSessionMirror.clear()
    await offlineDb.syncMeta.clear()
  })

  it('首次同步（無游標）：把整頁寫進鏡像並推進游標，sets 轉成 exerciseServerId 引用', async () => {
    mocks.sync.mockResolvedValueOnce(pageResponse([syncItem()]))

    await syncFromServer()

    expect(mocks.sync).toHaveBeenCalledWith({ since: undefined, page: 1, per_page: 100 })
    const record = await offlineDb.workoutSessionMirror.get('c-1')
    expect(record?.syncStatus).toBe('synced')
    expect(record?.serverId).toBe(1)
    expect(record?.sets).toEqual([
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
    ])
    const meta = await offlineDb.syncMeta.get('workoutLog')
    expect(meta?.lastSyncedAt).toBe('2026-07-25T05:00:00Z')
  })

  it('deleted_at 有值的項目：從鏡像移除，不寫入', async () => {
    await offlineDb.workoutSessionMirror.put({
      clientUuid: 'c-1',
      serverId: 1,
      title: '舊標題',
      note: null,
      startTime: '2026-07-20T04:00:00Z',
      endTime: '2026-07-20T05:00:00Z',
      sets: [],
      syncStatus: 'synced',
    })
    mocks.sync.mockResolvedValueOnce(
      pageResponse([
        syncItem({ deleted_at: '2026-07-31T00:00:00Z', updated_at: '2026-07-31T00:00:00Z' }),
      ]),
    )

    await syncFromServer()

    expect(await offlineDb.workoutSessionMirror.get('c-1')).toBeUndefined()
  })

  it('分頁抓到抓完為止：滿頁繼續下一頁，短頁停止', async () => {
    const fullPage = Array.from({ length: 100 }, (_, i) =>
      syncItem({
        client_uuid: `c-${i}`,
        id: i,
        updated_at: `2026-07-30T00:00:${String(i).padStart(2, '0')}Z`,
      }),
    )
    const shortPage = [
      syncItem({ client_uuid: 'c-last', id: 999, updated_at: '2026-07-31T00:00:00Z' }),
    ]
    mocks.sync
      .mockResolvedValueOnce(pageResponse(fullPage, { page: 1 }))
      .mockResolvedValueOnce(pageResponse(shortPage, { page: 2 }))

    await syncFromServer()

    expect(mocks.sync).toHaveBeenCalledTimes(2)
    // R-034：第二頁起改用上一頁最後一筆的 (updated_at, id) keyset，page 固定 1
    expect(mocks.sync).toHaveBeenNthCalledWith(2, {
      since: '2026-07-30T00:00:99Z',
      after_id: 99,
      page: 1,
      per_page: 100,
    })
    expect(await offlineDb.workoutSessionMirror.count()).toBe(101)
    const meta = await offlineDb.syncMeta.get('workoutLog')
    expect(meta?.lastSyncedAt).toBe('2026-07-31T00:00:00Z')
  })

  it('第二次呼叫會帶上次同步游標', async () => {
    await offlineDb.syncMeta.put({ module: 'workoutLog', lastSyncedAt: '2026-07-25T00:00:00Z' })
    mocks.sync.mockResolvedValueOnce(pageResponse([]))

    await syncFromServer()

    expect(mocks.sync).toHaveBeenCalledWith({
      since: '2026-07-24T23:59:00.000Z',
      page: 1,
      per_page: 100,
    })
  })

  it('result:false 時拋出 SyncIncompleteError，不寫入任何鏡像列，也不推進游標', async () => {
    mocks.sync.mockResolvedValueOnce({ result: false, data: null })

    await expect(syncFromServer()).rejects.toBeInstanceOf(SyncIncompleteError)
    expect(await offlineDb.workoutSessionMirror.count()).toBe(0)
    expect(await offlineDb.syncMeta.get('workoutLog')).toBeUndefined()
  })
})
