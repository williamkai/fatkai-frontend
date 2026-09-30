import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ActivityLevel } from '@/features/body-metric/types'
import { offlineDb } from '@/offline/storage/db'
import { AppError } from '@/core/http/errors'
import { SyncIncompleteError } from '@/offline/sync/pullSyncCursor'
import type { BodyMetricSyncItem } from '../types'
import { syncFromServer } from './pullSync'

const mocks = vi.hoisted(() => ({
  sync: vi.fn(),
}))

vi.mock('../api', () => ({
  bodyMetricAPI: {
    sync: mocks.sync,
  },
}))

function syncItem(overrides: Partial<BodyMetricSyncItem> = {}): BodyMetricSyncItem {
  return {
    id: 1,
    client_uuid: 'c-1',
    record_date: '2026-07-30',
    weight: 70,
    height: 175,
    body_fat: null,
    activity_level: ActivityLevel.MODERATE,
    bmr: 1650,
    tdee: 2500,
    goal_type: 'maintain',
    calorie_offset: 0,
    target_calories: 2500,
    updated_at: '2026-07-30T00:00:00Z',
    deleted_at: null,
    ...overrides,
  }
}

function pageResponse(items: BodyMetricSyncItem[], overrides: Record<string, unknown> = {}) {
  return {
    result: true,
    data: { items, total: items.length, page: 1, per_page: 100, total_pages: 1, ...overrides },
  }
}

describe('syncFromServer', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.bodyMetricMirror.clear()
    await offlineDb.syncMeta.clear()
  })

  it('首次同步（無游標）：把整頁寫進鏡像並推進游標', async () => {
    mocks.sync.mockResolvedValueOnce(pageResponse([syncItem()]))

    await syncFromServer()

    expect(mocks.sync).toHaveBeenCalledWith({ since: undefined, page: 1, per_page: 100 })
    const record = await offlineDb.bodyMetricMirror.get('c-1')
    expect(record?.syncStatus).toBe('synced')
    expect(record?.serverId).toBe(1)
    const meta = await offlineDb.syncMeta.get('bodyMetric')
    expect(meta?.lastSyncedAt).toBe('2026-07-30T00:00:00Z')
  })

  it('deleted_at 有值的項目：從鏡像移除，不寫入', async () => {
    await offlineDb.bodyMetricMirror.put({
      clientUuid: 'c-1',
      serverId: 1,
      recordDate: '2026-07-20',
      weight: 65,
      height: null,
      bodyFat: null,
      activityLevel: null,
      bmr: null,
      tdee: null,
      targetCalories: null,
      goalType: null,
      calorieOffset: null,
      syncStatus: 'synced',
    })
    mocks.sync.mockResolvedValueOnce(
      pageResponse([
        syncItem({ deleted_at: '2026-07-31T00:00:00Z', updated_at: '2026-07-31T00:00:00Z' }),
      ]),
    )

    await syncFromServer()

    expect(await offlineDb.bodyMetricMirror.get('c-1')).toBeUndefined()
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
    expect(await offlineDb.bodyMetricMirror.count()).toBe(101)
    const meta = await offlineDb.syncMeta.get('bodyMetric')
    expect(meta?.lastSyncedAt).toBe('2026-07-31T00:00:00Z')
  })

  it('第二次呼叫會帶上次同步游標', async () => {
    await offlineDb.syncMeta.put({ module: 'bodyMetric', lastSyncedAt: '2026-07-25T00:00:00Z' })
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
    expect(await offlineDb.bodyMetricMirror.count()).toBe(0)
    expect(await offlineDb.syncMeta.get('bodyMetric')).toBeUndefined()
  })

  it('本機有未上傳的 pending_update 草稿時，Pull sync 跳過覆寫，不推進游標', async () => {
    await offlineDb.bodyMetricMirror.put({
      clientUuid: 'c-1',
      serverId: 1,
      recordDate: '2026-07-20',
      weight: 66,
      height: null,
      bodyFat: null,
      activityLevel: null,
      bmr: null,
      tdee: null,
      targetCalories: null,
      goalType: null,
      calorieOffset: null,
      syncStatus: 'pending_update',
    })
    mocks.sync.mockResolvedValueOnce(
      pageResponse([
        syncItem({ client_uuid: 'c-1', weight: 70, updated_at: '2026-08-01T00:00:00Z' }),
      ]),
    )

    await expect(syncFromServer()).rejects.toBeInstanceOf(SyncIncompleteError)

    const record = await offlineDb.bodyMetricMirror.get('c-1')
    expect(record?.syncStatus).toBe('pending_update')
    expect(record?.weight).toBe(66)
    expect(await offlineDb.syncMeta.get('bodyMetric')).toBeUndefined()
  })

  it('M-FS-01 回歸：101 筆相同 updated_at，第二頁第一次網路錯誤，重試後 101 筆全部存在、才推進游標', async () => {
    const sameUpdatedAt = '2026-08-01T00:00:00Z'
    const serverItems = Array.from({ length: 101 }, (_, i) =>
      syncItem({ client_uuid: `c-${i}`, id: i, updated_at: sameUpdatedAt }),
    )
    let failPage2Once = true
    // API 替身真的依 since／page 篩選分頁，不能固定回傳預排頁面而掩蓋問題（見 M-FS-01 修復計畫 A1）。
    mocks.sync.mockImplementation(
      async ({
        since,
        after_id,
        page,
        per_page,
      }: {
        since?: string
        after_id?: number
        page: number
        per_page: number
      }) => {
        if (since !== undefined && after_id !== undefined && failPage2Once) {
          failPage2Once = false
          throw new AppError({ message: '網路錯誤', code: 'UNKNOWN', status: 0, handled: false })
        }
        // 後端語意（known-design §60）：帶 after_id 時用 (updated_at, id) keyset 並忽略 page，
        // 否則帶 since 用 updated_at > since，皆依 (updated_at, id) 遞增排序。
        const sorted = [...serverItems].sort(
          (a, b) => a.updated_at.localeCompare(b.updated_at) || a.id - b.id,
        )
        const keyset = since !== undefined && after_id !== undefined
        const filtered = keyset
          ? sorted.filter(
              (item) =>
                item.updated_at > since || (item.updated_at === since && item.id > after_id),
            )
          : since
            ? sorted.filter((item) => item.updated_at > since)
            : sorted
        const start = keyset ? 0 : (page - 1) * per_page
        const items = filtered.slice(start, start + per_page)
        return pageResponse(items, { page, total: filtered.length })
      },
    )

    // 第二頁真的丟出網路例外（不是 result:false），原樣往外拋，不偽裝成 SyncIncompleteError。
    await expect(syncFromServer()).rejects.toThrow('網路錯誤')
    // 第一頁已安全落地本機（允許安全重抓），但游標必須維持呼叫前的值（此處為尚未存在）。
    expect(await offlineDb.bodyMetricMirror.count()).toBe(100)
    expect(await offlineDb.syncMeta.get('bodyMetric')).toBeUndefined()

    await syncFromServer()

    expect(await offlineDb.bodyMetricMirror.count()).toBe(101)
    const clientUuids = new Set(
      (await offlineDb.bodyMetricMirror.toArray()).map((r) => r.clientUuid),
    )
    expect(clientUuids.size).toBe(101)
    const meta = await offlineDb.syncMeta.get('bodyMetric')
    expect(meta?.lastSyncedAt).toBe(sameUpdatedAt)
  })
})
