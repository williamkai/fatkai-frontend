import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/core/offline/db'
import { syncCategoryFromServer } from './pullSync'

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
