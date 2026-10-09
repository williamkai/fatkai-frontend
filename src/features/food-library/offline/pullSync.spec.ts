import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { offlineDb } from '@/offline/storage/db'
import { SyncIncompleteError } from '@/offline/sync/pullSyncCursor'
import type { FoodSyncItem } from '../types'
import { syncFromServer } from './pullSync'

const mocks = vi.hoisted(() => ({
  sync: vi.fn(),
}))

vi.mock('../api', () => ({
  foodItemAPI: {
    sync: mocks.sync,
  },
}))

function syncItem(overrides: Partial<FoodSyncItem> = {}): FoodSyncItem {
  return {
    id: 1,
    client_uuid: 'c-1',
    display_title: '雞胸肉',
    name: '雞胸肉',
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
    calories: 165,
    protein: 31,
    fat: 3.6,
    carbohydrates: 0,
    saturated_fat: null,
    trans_fat: null,
    sugar: null,
    fiber: null,
    sodium: 74,
    is_public: true,
    creator_id: null,
    parent_id: null,
    updated_at: '2026-07-25T05:00:00Z',
    deleted_at: null,
    ...overrides,
  }
}

function pageResponse(items: FoodSyncItem[], overrides: Record<string, unknown> = {}) {
  return {
    result: true,
    data: { items, total: items.length, page: 1, per_page: 200, total_pages: 1, ...overrides },
  }
}

describe('food-library syncFromServer', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.foodCatalogMirror.clear()
    await offlineDb.syncMeta.clear()
  })

  it('首次同步（無游標）：把整頁寫進目錄快取並推進游標', async () => {
    mocks.sync.mockResolvedValueOnce(pageResponse([syncItem()]))

    await syncFromServer()

    expect(mocks.sync).toHaveBeenCalledWith({ since: undefined, page: 1, per_page: 200 })
    const record = await offlineDb.foodCatalogMirror.get('c-1')
    expect(record?.syncStatus).toBe('synced')
    expect(record?.serverId).toBe(1)
    expect(record?.isPublic).toBe(true)
    expect(record?.updatedAt).toBe('2026-07-25T05:00:00Z')
    const meta = await offlineDb.syncMeta.get('foodCatalog')
    expect(meta?.lastSyncedAt).toBe('2026-07-25T05:00:00Z')
  })

  it('deleted_at 有值的項目：從目錄快取移除，不寫入', async () => {
    await offlineDb.foodCatalogMirror.put({
      clientUuid: 'c-1',
      serverId: 1,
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
      updatedAt: '2026-07-25T05:00:00Z',
    })
    mocks.sync.mockResolvedValueOnce(
      pageResponse([
        syncItem({ deleted_at: '2026-07-31T00:00:00Z', updated_at: '2026-07-31T00:00:00Z' }),
      ]),
    )

    await syncFromServer()

    expect(await offlineDb.foodCatalogMirror.get('c-1')).toBeUndefined()
  })

  it('分頁抓到抓完為止：滿頁繼續下一頁，短頁停止', async () => {
    const fullPage = Array.from({ length: 200 }, (_, i) =>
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
      since: '2026-07-30T00:00:199Z',
      after_id: 199,
      page: 1,
      per_page: 200,
    })
    expect(await offlineDb.foodCatalogMirror.count()).toBe(201)
    const meta = await offlineDb.syncMeta.get('foodCatalog')
    expect(meta?.lastSyncedAt).toBe('2026-07-31T00:00:00Z')
  })

  it('第二次呼叫會帶上次同步游標', async () => {
    await offlineDb.syncMeta.put({ module: 'foodCatalog', lastSyncedAt: '2026-07-25T00:00:00Z' })
    mocks.sync.mockResolvedValueOnce(pageResponse([]))

    await syncFromServer()

    expect(mocks.sync).toHaveBeenCalledWith({
      since: '2026-07-24T23:59:00.000Z',
      page: 1,
      per_page: 200,
    })
  })

  it('result:false 時拋出 SyncIncompleteError，不寫入任何鏡像列，也不推進游標', async () => {
    mocks.sync.mockResolvedValueOnce({ result: false, data: null })

    await expect(syncFromServer()).rejects.toBeInstanceOf(SyncIncompleteError)
    expect(await offlineDb.foodCatalogMirror.count()).toBe(0)
    expect(await offlineDb.syncMeta.get('foodCatalog')).toBeUndefined()
  })
})
