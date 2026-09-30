import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { offlineDb } from '@/offline/storage/db'
import { SyncIncompleteError } from '@/offline/sync/pullSyncCursor'
import type { DietLogSyncItem } from '../types'
import { syncFromServer } from './pullSync'

const mocks = vi.hoisted(() => ({
  sync: vi.fn(),
}))

vi.mock('../api', () => ({
  dietLogAPI: {
    sync: mocks.sync,
  },
}))

function syncItem(overrides: Partial<DietLogSyncItem> = {}): DietLogSyncItem {
  return {
    id: 1,
    client_uuid: 'c-1',
    food_item_id: 3,
    record_at: '2026-07-25T04:00:00Z',
    meal_type: 'breakfast',
    meal_type_label: '早餐',
    serving_count: 1,
    snapshot_food_name: '雞胸肉',
    snapshot_brand: null,
    snapshot_unit: '份',
    logged_calories: 165,
    logged_protein: 31,
    logged_fat: 3.6,
    logged_carbs: 0,
    logged_sodium: 74,
    display_title: '雞胸肉 (x1)',
    updated_at: '2026-07-25T05:00:00Z',
    deleted_at: null,
    ...overrides,
  }
}

function pageResponse(items: DietLogSyncItem[], overrides: Record<string, unknown> = {}) {
  return {
    result: true,
    data: { items, total: items.length, page: 1, per_page: 100, total_pages: 1, ...overrides },
  }
}

describe('diet-log syncFromServer', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.dietLogMirror.clear()
    await offlineDb.syncMeta.clear()
  })

  it('首次同步（無游標）：把整頁寫進鏡像並推進游標', async () => {
    mocks.sync.mockResolvedValueOnce(pageResponse([syncItem()]))

    await syncFromServer()

    expect(mocks.sync).toHaveBeenCalledWith({ since: undefined, page: 1, per_page: 100 })
    const record = await offlineDb.dietLogMirror.get('c-1')
    expect(record?.syncStatus).toBe('synced')
    expect(record?.serverId).toBe(1)
    expect(record?.foodServerId).toBe(3)
    expect(record?.foodClientUuid).toBeNull()
    const meta = await offlineDb.syncMeta.get('dietLog')
    expect(meta?.lastSyncedAt).toBe('2026-07-25T05:00:00Z')
  })

  it('deleted_at 有值的項目：從鏡像移除，不寫入', async () => {
    await offlineDb.dietLogMirror.put({
      clientUuid: 'c-1',
      serverId: 1,
      recordAt: '2026-07-20T04:00:00Z',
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
      syncStatus: 'synced',
    })
    mocks.sync.mockResolvedValueOnce(
      pageResponse([
        syncItem({ deleted_at: '2026-07-31T00:00:00Z', updated_at: '2026-07-31T00:00:00Z' }),
      ]),
    )

    await syncFromServer()

    expect(await offlineDb.dietLogMirror.get('c-1')).toBeUndefined()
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
    expect(await offlineDb.dietLogMirror.count()).toBe(101)
    const meta = await offlineDb.syncMeta.get('dietLog')
    expect(meta?.lastSyncedAt).toBe('2026-07-31T00:00:00Z')
  })

  it('第二次呼叫會帶上次同步游標', async () => {
    await offlineDb.syncMeta.put({ module: 'dietLog', lastSyncedAt: '2026-07-25T00:00:00Z' })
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
    expect(await offlineDb.dietLogMirror.count()).toBe(0)
    expect(await offlineDb.syncMeta.get('dietLog')).toBeUndefined()
  })
})
