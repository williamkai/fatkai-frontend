import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { createBudget } from './budgetRepository'
import {
  createCategory,
  ensureSeeded,
  hasReferences,
  listCategories,
  markSyncedIfUnchanged,
  resolveDisplayParentId,
  updateCategory,
} from './categoryRepository'
import { DEFAULT_CATEGORIES } from './defaultCategories'
import { findParentRecord } from './categoryTree'
import type { FinanceCategoryMirrorRecord, FinanceTransactionMirrorRecord } from './types'

const mocks = vi.hoisted(() => ({
  listDefaults: vi.fn(),
}))

vi.mock('../api/categories', () => ({
  financeCategoryAPI: {
    listDefaults: mocks.listDefaults,
  },
}))

const CATEGORY_A = 'category-a'
const CATEGORY_B = 'category-b'

function expenseTx(
  overrides: Partial<FinanceTransactionMirrorRecord> = {},
): FinanceTransactionMirrorRecord {
  return {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    syncStatus: 'pending_create',
    accountClientUuid: 'account-1',
    categoryClientUuid: CATEGORY_A,
    transactionType: 'expense',
    amount: 100,
    transactionAt: '2026-07-15T04:00:00.000Z',
    merchant: null,
    description: null,
    note: null,
    transferAccountClientUuid: null,
    ...overrides,
  }
}

/** 比照後端 has_delete_references：仍被交易或預算明細引用的分類不可刪除 */
describe('hasReferences', () => {
  beforeEach(async () => {
    await offlineDb.financeTransactionMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
  })

  it('被交易引用時回傳 true', async () => {
    await offlineDb.financeTransactionMirror.put(expenseTx())
    expect(await hasReferences(CATEGORY_A)).toBe(true)
  })

  it('被預算明細引用時回傳 true（本次擴充）', async () => {
    await createBudget({
      name: '每月生活預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: null,
      isActive: true,
      items: [{ categoryClientUuid: CATEGORY_A, limitAmount: 1000 }],
    })
    expect(await hasReferences(CATEGORY_A)).toBe(true)
  })

  it('底下還有子分類時回傳 true（後端 has_delete_references 的 child_exists）；子分類待同步刪除則不算', async () => {
    await offlineDb.financeCategoryMirror.clear()
    const base = {
      categoryType: 'expense' as const,
      icon: null,
      color: null,
      sortOrder: 0,
      isSystem: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }
    await offlineDb.financeCategoryMirror.bulkPut([
      {
        ...base,
        clientUuid: 'parent-synced',
        serverId: 30,
        name: '餐飲',
        parentServerId: null,
        parentClientUuid: null,
        syncStatus: 'synced',
      },
      {
        ...base,
        clientUuid: 'child-by-server',
        serverId: 31,
        name: '早餐',
        parentServerId: 30,
        parentClientUuid: null,
        syncStatus: 'synced',
      },
      {
        ...base,
        clientUuid: 'parent-draft',
        serverId: null,
        name: '交通',
        parentServerId: null,
        parentClientUuid: null,
        syncStatus: 'pending_create',
      },
      {
        ...base,
        clientUuid: 'child-by-draft',
        serverId: null,
        name: '捷運',
        parentServerId: null,
        parentClientUuid: 'parent-draft',
        syncStatus: 'pending_create',
      },
      {
        ...base,
        clientUuid: 'parent-2',
        serverId: 40,
        name: '娛樂',
        parentServerId: null,
        parentClientUuid: null,
        syncStatus: 'synced',
      },
      {
        ...base,
        clientUuid: 'child-deleted',
        serverId: 41,
        name: '電影',
        parentServerId: 40,
        parentClientUuid: null,
        syncStatus: 'pending_delete',
      },
    ])

    expect(await hasReferences('parent-synced')).toBe(true)
    expect(await hasReferences('parent-draft')).toBe(true)
    expect(await hasReferences('parent-2')).toBe(false)
  })

  it('完全沒有引用時回傳 false', async () => {
    expect(await hasReferences(CATEGORY_B)).toBe(false)
  })

  it('唯一引用該分類的交易已軟刪除（pending_delete）時回傳 false，不會永遠鎖死分類刪除', async () => {
    await offlineDb.financeTransactionMirror.put(expenseTx({ syncStatus: 'pending_delete' }))
    expect(await hasReferences(CATEGORY_A)).toBe(false)
  })

  it('同分類下還有其他未刪除的交易時，即使有一筆已軟刪除也仍回傳 true', async () => {
    await offlineDb.financeTransactionMirror.put(expenseTx({ syncStatus: 'pending_delete' }))
    await offlineDb.financeTransactionMirror.put(expenseTx({ syncStatus: 'synced' }))
    expect(await hasReferences(CATEGORY_A)).toBe(true)
  })
})

describe('ensureSeeded', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
  })

  it('listDefaults 成功時，種子的是真正的系統分類（真正 serverId／isSystem=true／synced）', async () => {
    mocks.listDefaults.mockResolvedValue({
      result: true,
      data: [
        { id: 1, name: '餐飲', category_type: 'expense', icon: '🍜', color: '#FF7043' },
        { id: 2, name: '薪資收入', category_type: 'income', icon: '💼', color: '#4CAF50' },
      ],
    })

    await ensureSeeded()
    const records = await listCategories()

    expect(records).toHaveLength(2)
    expect(records.every((r) => r.isSystem === true && r.syncStatus === 'synced')).toBe(true)
    expect(records.map((r) => r.serverId).sort()).toEqual([1, 2])
    expect(records.find((r) => r.name === '餐飲')?.color).toBe('#FF7043')
  })

  it('listDefaults 失敗時，退回內建的 12 項預設清單（serverId=null／isSystem=false／synced，不會被誤推送）', async () => {
    mocks.listDefaults.mockRejectedValue(new Error('network down'))

    await ensureSeeded()
    const records = await listCategories()

    expect(records).toHaveLength(DEFAULT_CATEGORIES.length)
    expect(records.every((r) => r.serverId === null && r.isSystem === false)).toBe(true)
    expect(records.every((r) => r.syncStatus === 'synced')).toBe(true)
  })

  it('listDefaults 回傳空陣列時，也退回內建清單', async () => {
    mocks.listDefaults.mockResolvedValue({ result: true, data: [] })

    await ensureSeeded()
    const records = await listCategories()

    expect(records).toHaveLength(DEFAULT_CATEGORIES.length)
  })

  it('併發呼叫只種一次，不會產生重複的系統分類', async () => {
    mocks.listDefaults.mockResolvedValue({
      result: true,
      data: [{ id: 1, name: '餐飲', category_type: 'expense', icon: '🍜', color: '#FF7043' }],
    })

    await Promise.all([ensureSeeded(), ensureSeeded(), listCategories()])

    expect(await offlineDb.financeCategoryMirror.count()).toBe(1)
    expect(mocks.listDefaults).toHaveBeenCalledTimes(1)
  })

  it('已經有真正系統分類時不重新種子，不呼叫 listDefaults', async () => {
    mocks.listDefaults.mockResolvedValue({
      result: true,
      data: [{ id: 1, name: '餐飲', category_type: 'expense', icon: '🍜', color: '#FF7043' }],
    })
    await ensureSeeded()
    mocks.listDefaults.mockClear()

    await ensureSeeded()

    expect(mocks.listDefaults).not.toHaveBeenCalled()
  })

  it('還卡在 fallback 清單時，每次呼叫都重試 listDefaults', async () => {
    mocks.listDefaults.mockRejectedValue(new Error('network down'))
    await ensureSeeded()
    mocks.listDefaults.mockClear()

    await ensureSeeded()

    expect(mocks.listDefaults).toHaveBeenCalledTimes(1)
  })

  it('重試成功後：名稱／類型對得上的 fallback 分類升級成真正系統分類，交易與預算的參照跟著改指向新 clientUuid', async () => {
    mocks.listDefaults.mockRejectedValue(new Error('network down'))
    await ensureSeeded()
    const fallbackFood = (await listCategories()).find((c) => c.name === '餐飲')
    if (!fallbackFood) throw new Error('fallback 餐飲分類不存在')

    await offlineDb.financeTransactionMirror.put(
      expenseTx({ categoryClientUuid: fallbackFood.clientUuid }),
    )
    await createBudget({
      name: '每月餐飲預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: null,
      isActive: true,
      items: [{ categoryClientUuid: fallbackFood.clientUuid, limitAmount: 3000 }],
    })

    mocks.listDefaults.mockResolvedValue({
      result: true,
      data: [{ id: 10, name: '餐飲', category_type: 'expense', icon: '🍜', color: '#FF7043' }],
    })
    await ensureSeeded()

    const records = await listCategories()
    expect(records.filter((c) => c.name === '餐飲')).toHaveLength(1)
    const realFood = records.find((c) => c.name === '餐飲')
    if (!realFood) throw new Error('升級後的真正系統分類不存在')
    expect(realFood.isSystem).toBe(true)
    expect(realFood.serverId).toBe(10)

    const tx = await offlineDb.financeTransactionMirror.toArray()
    expect(tx[0]?.categoryClientUuid).toBe(realFood.clientUuid)

    const budgets = await offlineDb.financeBudgetMirror.toArray()
    expect(budgets[0]?.items[0]?.categoryClientUuid).toBe(realFood.clientUuid)
  })

  it('升級 fallback 父分類時，掛在它底下的自訂子分類改指向新的系統分類，不會變成頂層', async () => {
    mocks.listDefaults.mockRejectedValue(new Error('network down'))
    await ensureSeeded()
    const fallbackFood = (await listCategories()).find((c) => c.name === '餐飲')
    if (!fallbackFood) throw new Error('fallback 餐飲分類不存在')
    const child = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: fallbackFood.clientUuid,
    })

    mocks.listDefaults.mockResolvedValue({
      result: true,
      data: [{ id: 10, name: '餐飲', category_type: 'expense', icon: '🍜', color: '#FF7043' }],
    })
    await ensureSeeded()

    const records = await listCategories()
    const realFood = records.find((c) => c.name === '餐飲')
    if (!realFood) throw new Error('升級後的真正系統分類不存在')
    const storedChild = records.find((c) => c.clientUuid === child.clientUuid)
    expect(storedChild?.parentClientUuid).toBe(realFood.clientUuid)
    expect(findParentRecord(storedChild!, records)?.clientUuid).toBe(realFood.clientUuid)
  })

  it('重試成功後：對不上名稱的 fallback 分類（使用者已改名）保留，轉成待推送的個人自訂分類', async () => {
    mocks.listDefaults.mockRejectedValue(new Error('network down'))
    await ensureSeeded()
    const fallbackFood = (await listCategories()).find((c) => c.name === '餐飲')
    if (!fallbackFood) throw new Error('fallback 餐飲分類不存在')
    await offlineDb.financeCategoryMirror.update(fallbackFood.clientUuid, { name: '我的餐飲分類' })

    mocks.listDefaults.mockResolvedValue({
      result: true,
      data: [{ id: 10, name: '餐飲', category_type: 'expense', icon: '🍜', color: '#FF7043' }],
    })
    await ensureSeeded()

    const records = await listCategories()
    const renamed = records.find((c) => c.name === '我的餐飲分類')
    expect(renamed).toMatchObject({ syncStatus: 'pending_create', isSystem: false })
    expect(records.some((c) => c.name === '餐飲' && c.isSystem)).toBe(true)
  })
})

describe('updateCategory／markSyncedIfUnchanged：sort_order 與欄位對齊', () => {
  beforeEach(async () => {
    await offlineDb.financeCategoryMirror.clear()
  })

  it('updateCategory 帶 sortOrder 時寫入新值並戳新的 updatedAt，未帶到的欄位維持原樣', async () => {
    // 只假 Date、不假 setTimeout 等計時器：Dexie／fake-indexeddb 內部排程依賴真實 setTimeout，
    // 整套 vi.useFakeTimers() 會讓底層 IndexedDB 交易永遠不觸發、測試卡死逾時。
    // 讓 create／update 的 now = new Date().toISOString() 落在不同毫秒：真實時鐘下兩次呼叫常常
    // 快到落在同一毫秒，導致這個斷言間歇性失敗（並非 production code 的 bug，純粹測試計時精度問題）。
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
      const category = await createCategory({
        name: '餐飲',
        categoryType: 'expense',
        icon: null,
        color: null,
        sortOrder: 0,
        parentServerId: null,
        parentClientUuid: null,
      })

      vi.setSystemTime(new Date('2026-01-01T00:00:01.000Z'))
      const updated = await updateCategory(category.clientUuid, { sortOrder: 5 })

      expect(updated?.sortOrder).toBe(5)
      expect(updated?.name).toBe('餐飲')
      expect(updated?.updatedAt).not.toBe(category.updatedAt)
    } finally {
      vi.useRealTimers()
    }
  })

  it('markSyncedIfUnchanged 寫入完整伺服器權威值（sortOrder／parentServerId／createdAt／updatedAt），並清空 parentClientUuid', async () => {
    const draft = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: 'parent-draft-uuid',
    })

    await markSyncedIfUnchanged(draft, {
      serverId: 88,
      sortOrder: 3,
      parentServerId: 12,
      createdAt: '2026-02-01T00:00:00Z',
      updatedAt: '2026-02-01T00:00:00Z',
    })

    const synced = (await listCategories()).find((c) => c.clientUuid === draft.clientUuid)
    expect(synced).toMatchObject({
      serverId: 88,
      sortOrder: 3,
      parentServerId: 12,
      parentClientUuid: null,
      createdAt: '2026-02-01T00:00:00Z',
      updatedAt: '2026-02-01T00:00:00Z',
      syncStatus: 'synced',
    })
  })
})

describe('resolveDisplayParentId', () => {
  function record(
    overrides: Partial<FinanceCategoryMirrorRecord> = {},
  ): FinanceCategoryMirrorRecord {
    return {
      clientUuid: 'c-1',
      serverId: null,
      name: '分類',
      categoryType: 'expense',
      icon: null,
      color: null,
      isSystem: false,
      syncStatus: 'synced',
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      ...overrides,
    }
  }

  it('沒有父分類時回傳 null', () => {
    const child = record({ clientUuid: 'c-1' })
    expect(resolveDisplayParentId(child, [child])).toBeNull()
  })

  it('透過 parentClientUuid 解析出父分類的本機合成 id（本機新建、父分類尚未推送過的情境）', () => {
    const parent = record({ clientUuid: 'parent-uuid', serverId: null })
    const child = record({ clientUuid: 'child-uuid', parentClientUuid: 'parent-uuid' })

    const resolved = resolveDisplayParentId(child, [parent, child])

    expect(resolved).toBe(localIdFromClientUuid('parent-uuid'))
  })

  it('透過 parentServerId 解析出父分類的本機合成 id（pull sync／系統分類種子的情境）', () => {
    const parent = record({ clientUuid: 'parent-uuid', serverId: 10 })
    const child = record({ clientUuid: 'child-uuid', parentServerId: 10 })

    const resolved = resolveDisplayParentId(child, [parent, child])

    expect(resolved).toBe(localIdFromClientUuid('parent-uuid'))
  })

  it('父分類尚未同步到本機（查不到）時回傳 null，等父分類之後同步下來會自我修復', () => {
    const child = record({ clientUuid: 'child-uuid', parentServerId: 999 })

    expect(resolveDisplayParentId(child, [child])).toBeNull()
  })
})
