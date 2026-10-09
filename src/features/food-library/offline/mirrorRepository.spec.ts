import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import { offlineDb } from '@/offline/storage/db'
import {
  createOfflineFood,
  getByClientUuid,
  listCatalog,
  listPending,
  markSynced,
  removeByClientUuid,
  searchCatalog,
  setStatus,
  updateLocalFields,
  upsertFromServer,
} from './mirrorRepository'
import type { FoodCatalogMirrorRecord, OfflineFoodInput } from './types'

const INPUT: OfflineFoodInput = {
  name: '自製便當',
  brand: null,
  vendors: [],
  categoryId: null,
  categoryName: null,
  caffeine: null,
  allergens: null,
  description: null,
  servingAmount: 1,
  servingUnit: '份',
  totalServings: 1,
  calories: 600,
  protein: 30,
  fat: 20,
  carbohydrates: 70,
  saturatedFat: null,
  transFat: null,
  sugar: null,
  fiber: null,
  sodium: null,
}

function serverRow(overrides: Partial<FoodCatalogMirrorRecord> = {}): FoodCatalogMirrorRecord {
  return {
    clientUuid: 'server-c1',
    serverId: 20,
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
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('food-library mirrorRepository', () => {
  beforeEach(async () => {
    await offlineDb.foodCatalogMirror.clear()
  })

  it('createOfflineFood 產生 clientUuid、pending_create 狀態，預設為公開項目', async () => {
    const draft = await createOfflineFood(INPUT)

    expect(draft.clientUuid).toBeTruthy()
    expect(draft.serverId).toBeNull()
    expect(draft.syncStatus).toBe('pending_create')
    expect(draft.isPublic).toBe(true)
    expect(draft.creatorId).toBeNull()

    const stored = await offlineDb.foodCatalogMirror.get(draft.clientUuid)
    expect(stored).toEqual(draft)
  })

  it('listCatalog 回傳全部目錄快取（公開＋私人＋自訂草稿）', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1' }))
    await createOfflineFood(INPUT)

    expect(await listCatalog()).toHaveLength(2)
  })

  it('searchCatalog 依名稱或品牌關鍵字（不分大小寫）過濾，空關鍵字回傳全部', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1', name: '雞胸肉', brand: null }))
    await upsertFromServer(serverRow({ clientUuid: 'c-2', name: '燕麥片', brand: 'Quaker' }))

    expect((await searchCatalog('雞胸')).map((r) => r.clientUuid)).toEqual(['c-1'])
    expect((await searchCatalog('quaker')).map((r) => r.clientUuid)).toEqual(['c-2'])
    expect(await searchCatalog('')).toHaveLength(2)
    expect(await searchCatalog('不存在的關鍵字')).toHaveLength(0)
  })

  it('searchCatalog 也比對廠商名稱（搜「全家」找得到全家商品），與後端 keyword 行為一致', async () => {
    await upsertFromServer(
      serverRow({ clientUuid: 'c-1', name: '飯糰', vendors: [{ id: 1, name: '全家' }] }),
    )
    await upsertFromServer(
      serverRow({ clientUuid: 'c-2', name: '飯糰', vendors: [{ id: 2, name: '7-11' }] }),
    )
    // 升級前建立的草稿沒有 vendors 欄位，不能讓搜尋拋錯
    await upsertFromServer({
      ...serverRow({ clientUuid: 'c-3', name: '便當' }),
      vendors: undefined,
    } as never)

    expect((await searchCatalog('全家')).map((r) => r.clientUuid)).toEqual(['c-1'])
    expect((await searchCatalog('便當')).map((r) => r.clientUuid)).toEqual(['c-3'])
  })

  it('getByClientUuid 找得到回傳該筆，找不到回傳 undefined', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1' }))

    expect((await getByClientUuid('c-1'))?.clientUuid).toBe('c-1')
    expect(await getByClientUuid('missing')).toBeUndefined()
  })

  it('listPending 只回傳非 synced 狀態的列（僅本機自訂草稿會是非 synced）', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-synced' }))
    const draft = await createOfflineFood(INPUT)

    const pending = await listPending()

    expect(pending.map((r) => r.clientUuid)).toEqual([draft.clientUuid])
  })

  it('setStatus／markSynced／removeByClientUuid 可個別更新狀態、轉正與移除', async () => {
    const draft = await createOfflineFood(INPUT)

    await setStatus(draft.clientUuid, 'blocked')
    expect((await getByClientUuid(draft.clientUuid))?.syncStatus).toBe('blocked')

    await markSynced(draft.clientUuid, {
      serverId: 88,
      isPublic: false,
      parentId: 10,
      updatedAt: '2026-02-01T00:00:00Z',
    })
    const synced = await getByClientUuid(draft.clientUuid)
    expect(synced?.syncStatus).toBe('synced')
    expect(synced?.serverId).toBe(88)
    expect(synced?.isPublic).toBe(false)
    expect(synced?.parentId).toBe(10)
    expect(synced?.updatedAt).toBe('2026-02-01T00:00:00Z')

    await removeByClientUuid(draft.clientUuid)
    expect(await getByClientUuid(draft.clientUuid)).toBeUndefined()
  })

  it('updateLocalFields 只 partial 更新帶到的欄位，不動 syncStatus／serverId 等其他欄位', async () => {
    const draft = await createOfflineFood(INPUT)

    await updateLocalFields(draft.clientUuid, { name: '改名後的便當', calories: 700 })

    const updated = await getByClientUuid(draft.clientUuid)
    expect(updated?.name).toBe('改名後的便當')
    expect(updated?.calories).toBe(700)
    // 沒帶到的欄位維持原樣
    expect(updated?.protein).toBe(INPUT.protein)
    expect(updated?.syncStatus).toBe('pending_create')
    expect(updated?.serverId).toBeNull()
    expect(updated?.updatedAt).toBeTruthy()

    // 已同步項目一樣可用（線上編輯成功後 patch 本機快取走的正是這條路），
    // syncStatus／serverId 不會因為呼叫這支而被動到；updatedAt 則要被推進到「現在」，
    // 這正是本機優先模式「最近更新」排序的資料來源
    await upsertFromServer(serverRow({ clientUuid: 'synced-1' }))
    await updateLocalFields('synced-1', { name: '線上編輯後的新名稱' })
    const synced = await getByClientUuid('synced-1')
    expect(synced?.name).toBe('線上編輯後的新名稱')
    expect(synced?.syncStatus).toBe('synced')
    expect(synced?.serverId).toBe(20)
    expect(synced?.updatedAt).not.toBe(serverRow().updatedAt)
  })

  it('upsertFromServer 用 clientUuid 覆蓋既有列（新增或更新皆可）', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1', name: '第一版' }))
    await upsertFromServer(serverRow({ clientUuid: 'c-1', name: '第二版' }))

    const records = await listCatalog()
    expect(records).toHaveLength(1)
    expect(records[0]?.name).toBe('第二版')
  })
})
