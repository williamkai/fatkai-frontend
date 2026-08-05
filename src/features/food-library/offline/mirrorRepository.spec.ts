import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import { offlineDb } from '@/core/offline/db'
import {
  createOfflineFood,
  getByClientUuid,
  listCatalog,
  listPending,
  markSynced,
  removeByClientUuid,
  searchCatalog,
  setStatus,
  upsertFromServer,
} from './mirrorRepository'
import type { FoodCatalogMirrorRecord, OfflineFoodInput } from './types'

const INPUT: OfflineFoodInput = {
  name: '自製便當',
  brand: null,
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

    await markSynced(draft.clientUuid, { serverId: 88, isPublic: false, parentId: 10 })
    const synced = await getByClientUuid(draft.clientUuid)
    expect(synced?.syncStatus).toBe('synced')
    expect(synced?.serverId).toBe(88)
    expect(synced?.isPublic).toBe(false)
    expect(synced?.parentId).toBe(10)

    await removeByClientUuid(draft.clientUuid)
    expect(await getByClientUuid(draft.clientUuid)).toBeUndefined()
  })

  it('upsertFromServer 用 clientUuid 覆蓋既有列（新增或更新皆可）', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1', name: '第一版' }))
    await upsertFromServer(serverRow({ clientUuid: 'c-1', name: '第二版' }))

    const records = await listCatalog()
    expect(records).toHaveLength(1)
    expect(records[0]?.name).toBe('第二版')
  })
})
