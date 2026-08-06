import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/core/offline/db'
import { syncCategoryFromServer, toCategoryMirrorRecord } from './pullSync'
import type { CategoryItem } from '../types'

const mocks = vi.hoisted(() => {
  const EMPTY_PAGE = {
    result: true,
    data: { items: [], total: 0, page: 1, per_page: 100, total_pages: 1 },
  }
  return {
    categorySync: vi.fn(),
    listDefaults: vi.fn(),
    EMPTY_PAGE,
  }
})

vi.mock('../api', () => ({
  financeAccountAPI: { sync: vi.fn().mockResolvedValue(mocks.EMPTY_PAGE) },
  financeCategoryAPI: { sync: mocks.categorySync },
  financeBudgetAPI: { sync: vi.fn().mockResolvedValue(mocks.EMPTY_PAGE) },
  financeGoalAPI: { sync: vi.fn().mockResolvedValue(mocks.EMPTY_PAGE) },
  financeTransactionAPI: { sync: vi.fn().mockResolvedValue(mocks.EMPTY_PAGE) },
}))

vi.mock('../api/categories', () => ({
  financeCategoryAPI: { listDefaults: mocks.listDefaults },
}))

const REPAIR_MARKER = 'financeCategoryLinkRepairV1'

describe('syncCategoryFromServer 的分類斷鏈一次性修復', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.categorySync.mockResolvedValue(mocks.EMPTY_PAGE)
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.syncMeta.clear()
  })

  it('系統分類種好、Budget/Transaction 游標已存在時：清掉游標並標記已修復', async () => {
    mocks.listDefaults.mockResolvedValue({
      result: true,
      data: [{ id: 1, name: '餐飲', category_type: 'expense', icon: '🍜', color: '#FF7043' }],
    })
    await offlineDb.syncMeta.put({ module: 'financeBudget', lastSyncedAt: '2026-01-01T00:00:00Z' })
    await offlineDb.syncMeta.put({
      module: 'financeTransaction',
      lastSyncedAt: '2026-01-01T00:00:00Z',
    })

    await syncCategoryFromServer()

    expect(await offlineDb.syncMeta.get('financeBudget')).toBeUndefined()
    expect(await offlineDb.syncMeta.get('financeTransaction')).toBeUndefined()
    expect(await offlineDb.syncMeta.get(REPAIR_MARKER)).toBeDefined()
  })

  it('已經修復過（標記存在）：不會重複清游標', async () => {
    mocks.listDefaults.mockResolvedValue({
      result: true,
      data: [{ id: 1, name: '餐飲', category_type: 'expense', icon: '🍜', color: '#FF7043' }],
    })
    await offlineDb.syncMeta.put({ module: REPAIR_MARKER, lastSyncedAt: '2026-01-01T00:00:00Z' })
    await offlineDb.syncMeta.put({ module: 'financeBudget', lastSyncedAt: '2026-02-01T00:00:00Z' })
    await offlineDb.syncMeta.put({
      module: 'financeTransaction',
      lastSyncedAt: '2026-02-01T00:00:00Z',
    })

    await syncCategoryFromServer()

    expect((await offlineDb.syncMeta.get('financeBudget'))?.lastSyncedAt).toBe(
      '2026-02-01T00:00:00Z',
    )
    expect((await offlineDb.syncMeta.get('financeTransaction'))?.lastSyncedAt).toBe(
      '2026-02-01T00:00:00Z',
    )
  })

  it('系統分類還沒種好（真的離線）：不清游標也不標記已修復，下次還會重試', async () => {
    mocks.listDefaults.mockRejectedValue(new Error('network down'))
    await offlineDb.syncMeta.put({ module: 'financeBudget', lastSyncedAt: '2026-01-01T00:00:00Z' })
    await offlineDb.syncMeta.put({
      module: 'financeTransaction',
      lastSyncedAt: '2026-01-01T00:00:00Z',
    })

    await syncCategoryFromServer()

    expect(await offlineDb.syncMeta.get('financeBudget')).toBeDefined()
    expect(await offlineDb.syncMeta.get('financeTransaction')).toBeDefined()
    expect(await offlineDb.syncMeta.get(REPAIR_MARKER)).toBeUndefined()
  })
})

describe('toCategoryMirrorRecord', () => {
  function categoryItem(overrides: Partial<CategoryItem> = {}): CategoryItem {
    return {
      id: 42,
      client_uuid: 'server-c1',
      name: '外食',
      category_type: 'expense',
      icon: '🍜',
      color: '#FF7043',
      sort_order: 3,
      is_system: false,
      parent_id: 10,
      parent: null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
      ...overrides,
    }
  }

  it('完整映射 sort_order／parent_id／created_at／updated_at，parent_id 原樣存成 parentServerId 供讀取時查表解析', () => {
    const record = toCategoryMirrorRecord(categoryItem())

    expect(record).toMatchObject({
      clientUuid: 'server-c1',
      serverId: 42,
      sortOrder: 3,
      parentServerId: 10,
      parentClientUuid: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
      isSystem: false,
      syncStatus: 'synced',
    })
  })

  it('頂層分類（parent_id 為 null）映射出 parentServerId 為 null', () => {
    const record = toCategoryMirrorRecord(categoryItem({ parent_id: null }))

    expect(record.parentServerId).toBeNull()
  })
})
