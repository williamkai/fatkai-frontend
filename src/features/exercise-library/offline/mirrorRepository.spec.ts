import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import { offlineDb } from '@/core/offline/db'
import {
  createOfflineExercise,
  getByClientUuid,
  listCatalog,
  listPending,
  markSynced,
  removeByClientUuid,
  searchCatalog,
  setStatus,
  upsertFromServer,
} from './mirrorRepository'
import type { ExerciseCatalogMirrorRecord, OfflineExerciseInput } from './types'

const INPUT: OfflineExerciseInput = {
  name: '自訂弓箭步',
  part: '腿',
  exerciseType: null,
  description: null,
}

function serverRow(
  overrides: Partial<ExerciseCatalogMirrorRecord> = {},
): ExerciseCatalogMirrorRecord {
  return {
    clientUuid: 'c-synced',
    serverId: 20,
    name: '臥推',
    part: '胸',
    exerciseType: '槓鈴',
    description: null,
    isPublic: true,
    creatorId: null,
    parentId: null,
    imageUrl: null,
    syncStatus: 'synced',
    ...overrides,
  }
}

describe('exercise-library mirrorRepository', () => {
  beforeEach(async () => {
    await offlineDb.exerciseCatalogMirror.clear()
  })

  it('createOfflineExercise 建立 pending_create 草稿，clientUuid 隨機產生、serverId 為 null', async () => {
    const record = await createOfflineExercise(INPUT)

    expect(record.serverId).toBeNull()
    expect(record.syncStatus).toBe('pending_create')
    expect(record.isPublic).toBe(true)
    expect(typeof record.clientUuid).toBe('string')
    expect(await offlineDb.exerciseCatalogMirror.get(record.clientUuid)).toMatchObject(record)
  })

  it('searchCatalog 依名稱／部位／類型比對，空關鍵字回傳全部', async () => {
    await upsertFromServer(
      serverRow({ clientUuid: 'c-1', name: '臥推', part: '胸', exerciseType: '槓鈴' }),
    )
    await upsertFromServer(
      serverRow({ clientUuid: 'c-2', name: '深蹲', part: '腿', exerciseType: '槓鈴' }),
    )

    expect((await searchCatalog('臥推')).map((r) => r.clientUuid)).toEqual(['c-1'])
    expect((await searchCatalog('')).map((r) => r.clientUuid).sort()).toEqual(['c-1', 'c-2'])
  })

  it('getByClientUuid 找得到回傳該筆，找不到回傳 undefined', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-1' }))

    expect((await getByClientUuid('c-1'))?.clientUuid).toBe('c-1')
    expect(await getByClientUuid('missing')).toBeUndefined()
  })

  it('listPending 只回傳非 synced 狀態的列（僅本機自訂草稿會是非 synced）', async () => {
    await upsertFromServer(serverRow({ clientUuid: 'c-synced' }))
    const draft = await createOfflineExercise(INPUT)

    const pending = await listPending()

    expect(pending.map((r) => r.clientUuid)).toEqual([draft.clientUuid])
  })

  it('setStatus／markSynced／removeByClientUuid 可個別更新狀態、轉正與移除', async () => {
    const draft = await createOfflineExercise(INPUT)

    await setStatus(draft.clientUuid, 'blocked')
    expect((await getByClientUuid(draft.clientUuid))?.syncStatus).toBe('blocked')

    // 建立即分支：伺服器回應可能是 fork（isPublic=false、parentId 有值），markSynced 要一併寫回。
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
