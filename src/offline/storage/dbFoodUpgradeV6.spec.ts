import 'fake-indexeddb/auto'

import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'

import { AppOfflineDatabase } from '@/offline/storage/db'

const DB_NAME = 'williamkai-offline'

/** 舊版（v5）的 schema，用來模擬已經同步過食物庫的舊裝置 */
async function seedV5(): Promise<void> {
  const old = new Dexie(DB_NAME)
  old.version(5).stores({
    profile_snapshot: 'userUuid',
    body_metric_mirror: 'clientUuid, serverId, syncStatus, recordDate',
    sync_meta: 'module',
    food_catalog_mirror: 'clientUuid, serverId, syncStatus, isPublic',
    exercise_catalog_mirror: 'clientUuid, serverId, syncStatus, isPublic',
    diet_log_mirror: 'clientUuid, serverId, syncStatus, recordAt',
    workout_session_mirror: 'clientUuid, serverId, syncStatus, startTime',
    finance_account_mirror: 'clientUuid, serverId, syncStatus',
    finance_category_mirror: 'clientUuid, serverId, syncStatus, categoryType',
    finance_transaction_mirror:
      'clientUuid, serverId, syncStatus, accountClientUuid, transactionAt',
    finance_budget_mirror: 'clientUuid, serverId, syncStatus, isActive',
    finance_goal_mirror: 'clientUuid, serverId, syncStatus, linkedAccountClientUuid, status',
  })
  await old.open()
  await old.table('food_catalog_mirror').bulkPut([
    { clientUuid: 'synced-1', serverId: 1, syncStatus: 'synced', isPublic: true },
    { clientUuid: 'draft-1', serverId: null, syncStatus: 'pending_create', isPublic: true },
  ])
  await old.table('exercise_catalog_mirror').put({
    clientUuid: 'ex-1',
    serverId: 5,
    syncStatus: 'synced',
    isPublic: true,
  })
  await old.table('sync_meta').bulkPut([
    { module: 'foodCatalog', lastSyncedAt: '2026-10-01T00:00:00Z' },
    { module: 'foodCatalog::pullSyncRepairV1', lastSyncedAt: '2026-10-01T00:00:00Z' },
    { module: 'exerciseCatalog', lastSyncedAt: '2026-10-01T00:00:00Z' },
  ])
  old.close()
}

let upgraded: AppOfflineDatabase | null = null

afterEach(async () => {
  upgraded?.close()
  upgraded = null
  await Dexie.delete(DB_NAME)
})

describe('Dexie v6：食物新增廠商／分類欄位', () => {
  it('升級時清掉已同步的食物與同步游標（強制完整重新同步），保留離線草稿與其他模組', async () => {
    await Dexie.delete(DB_NAME)
    await seedV5()

    upgraded = new AppOfflineDatabase()
    await upgraded.open()

    const foods = await upgraded.foodCatalogMirror.toArray()
    expect(foods.map((row) => row.clientUuid)).toEqual(['draft-1'])
    expect(await upgraded.syncMeta.get('foodCatalog')).toBeUndefined()
    expect(await upgraded.syncMeta.get('foodCatalog::pullSyncRepairV1')).toBeUndefined()
    expect(await upgraded.syncMeta.get('exerciseCatalog')).toBeDefined()
    expect(await upgraded.exerciseCatalogMirror.count()).toBe(1)
  })

  it('新增廠商、分類、營養選項三張鏡像表', async () => {
    await Dexie.delete(DB_NAME)
    upgraded = new AppOfflineDatabase()
    await upgraded.open()

    await upgraded.foodVendorMirror.put({
      id: 1,
      code: 'family_mart',
      name: '全家',
      channel: 'convenience_store',
      channelLabel: '超商',
      sortOrder: 1,
    })
    expect(await upgraded.foodVendorMirror.count()).toBe(1)
    expect(await upgraded.foodCategoryMirror.count()).toBe(0)
    expect(await upgraded.foodOptionMirror.count()).toBe(0)
  })
})
