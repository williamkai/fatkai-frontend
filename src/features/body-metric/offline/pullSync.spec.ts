import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ActivityLevel } from '@/core/types'
import { offlineDb } from '@/core/offline/db'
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
    expect(mocks.sync).toHaveBeenNthCalledWith(2, { since: undefined, page: 2, per_page: 100 })
    expect(await offlineDb.bodyMetricMirror.count()).toBe(101)
    const meta = await offlineDb.syncMeta.get('bodyMetric')
    expect(meta?.lastSyncedAt).toBe('2026-07-31T00:00:00Z')
  })

  it('第二次呼叫會帶上次同步游標', async () => {
    await offlineDb.syncMeta.put({ module: 'bodyMetric', lastSyncedAt: '2026-07-25T00:00:00Z' })
    mocks.sync.mockResolvedValueOnce(pageResponse([]))

    await syncFromServer()

    expect(mocks.sync).toHaveBeenCalledWith({
      since: '2026-07-25T00:00:00Z',
      page: 1,
      per_page: 100,
    })
  })

  it('result:false 時安靜停止，不丟例外', async () => {
    mocks.sync.mockResolvedValueOnce({ result: false, data: null })

    await expect(syncFromServer()).resolves.toBeUndefined()
    expect(await offlineDb.bodyMetricMirror.count()).toBe(0)
  })
})
