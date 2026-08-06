import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { offlineDb } from '@/core/offline/db'
import { createCategory } from './categoryRepository'
import { pushCategoryDraft, resolveCategoryServerId } from './pushQueue'

const mocks = vi.hoisted(() => ({
  categoryCreate: vi.fn(),
  categoryUpdate: vi.fn(),
}))

vi.mock('../api', () => ({
  financeAccountAPI: {},
  financeBudgetAPI: {},
  financeCategoryAPI: { create: mocks.categoryCreate, update: mocks.categoryUpdate },
  financeGoalAPI: {},
  financeTransactionAPI: {},
}))

const RESPONSE_BASE = {
  sort_order: 0,
  parent_id: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('finance pushQueue: pushCategoryDraft 父分類解析', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeCategoryMirror.clear()
  })

  it('parentServerId 直接透傳到 create payload 的 parent_id', async () => {
    mocks.categoryCreate.mockResolvedValue({
      result: true,
      data: { id: 99, ...RESPONSE_BASE, parent_id: 10 },
    })
    const draft = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 2,
      parentServerId: 10,
      parentClientUuid: null,
    })

    const outcome = await pushCategoryDraft(draft)

    expect(outcome).toBe('ok')
    expect(mocks.categoryCreate).toHaveBeenCalledWith(
      expect.objectContaining({ parent_id: 10, sort_order: 2 }),
    )
  })

  it('parentClientUuid 指向尚未推送的本機草稿：先推送父分類拿到伺服器 id，再帶入子分類的 create payload', async () => {
    const parent = await createCategory({
      name: '飲食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    const child = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: parent.clientUuid,
    })
    mocks.categoryCreate
      .mockResolvedValueOnce({ result: true, data: { id: 501, ...RESPONSE_BASE } })
      .mockResolvedValueOnce({ result: true, data: { id: 502, ...RESPONSE_BASE, parent_id: 501 } })

    const outcome = await pushCategoryDraft(child)

    expect(outcome).toBe('ok')
    expect(mocks.categoryCreate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ parent_id: 501 }),
    )
    const storedParent = await offlineDb.financeCategoryMirror.get(parent.clientUuid)
    expect(storedParent?.serverId).toBe(501)
  })

  it('父分類草稿推送失敗時，子分類整筆 skip，不呼叫子分類的 create', async () => {
    const parent = await createCategory({
      name: '飲食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    const child = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: parent.clientUuid,
    })
    mocks.categoryCreate.mockResolvedValueOnce({ result: false, message: 'boom' })

    const outcome = await pushCategoryDraft(child)

    expect(outcome).toBe('skip')
    expect(mocks.categoryCreate).toHaveBeenCalledTimes(1)
  })

  it('markCategorySynced 收到完整回填欄位並清空 parentClientUuid', async () => {
    const parent = await createCategory({
      name: '飲食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    const child = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 3,
      parentServerId: null,
      parentClientUuid: parent.clientUuid,
    })
    mocks.categoryCreate
      .mockResolvedValueOnce({ result: true, data: { id: 501, ...RESPONSE_BASE } })
      .mockResolvedValueOnce({
        result: true,
        data: { id: 502, ...RESPONSE_BASE, sort_order: 3, parent_id: 501 },
      })

    await pushCategoryDraft(child)

    const stored = await offlineDb.financeCategoryMirror.get(child.clientUuid)
    expect(stored).toMatchObject({
      serverId: 502,
      sortOrder: 3,
      parentServerId: 501,
      parentClientUuid: null,
      syncStatus: 'synced',
    })
  })

  it('pending_update 送出 sort_order，不送 parent_id（父分類建立後不可變更）', async () => {
    const draft = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 1,
      parentServerId: null,
      parentClientUuid: null,
    })
    await offlineDb.financeCategoryMirror.update(draft.clientUuid, {
      serverId: 200,
      syncStatus: 'pending_update',
      sortOrder: 7,
    })
    const updated = await offlineDb.financeCategoryMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')
    mocks.categoryUpdate.mockResolvedValue({
      result: true,
      data: { id: 200, ...RESPONSE_BASE, sort_order: 7 },
    })

    const outcome = await pushCategoryDraft(updated)

    expect(outcome).toBe('ok')
    expect(mocks.categoryUpdate).toHaveBeenCalledWith(
      200,
      expect.not.objectContaining({ parent_id: expect.anything() }),
    )
    expect(mocks.categoryUpdate).toHaveBeenCalledWith(
      200,
      expect.objectContaining({ sort_order: 7 }),
    )
  })
})

describe('finance pushQueue: resolveCategoryServerId', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeCategoryMirror.clear()
  })

  it('已有 serverId 時直接回傳，不呼叫 API', async () => {
    const record = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    await offlineDb.financeCategoryMirror.update(record.clientUuid, { serverId: 55 })

    expect(await resolveCategoryServerId(record.clientUuid)).toBe(55)
    expect(mocks.categoryCreate).not.toHaveBeenCalled()
  })

  it('尚未推送時立即推送一次，成功回傳新 id', async () => {
    const record = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    mocks.categoryCreate.mockResolvedValue({ result: true, data: { id: 77, ...RESPONSE_BASE } })

    expect(await resolveCategoryServerId(record.clientUuid)).toBe(77)
  })

  it('找不到該 clientUuid 時回傳 null', async () => {
    expect(await resolveCategoryServerId('missing')).toBeNull()
  })
})
