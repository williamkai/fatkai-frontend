import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import { offlineDb } from '@/offline/storage/db'
import type {
  BodyMetricMirrorRecord,
  BodyMetricSyncStatus,
} from '@/features/body-metric/offline/types'
import { createMirrorTableHelpers } from './createMirrorTableHelpers'

const helpers = createMirrorTableHelpers<BodyMetricMirrorRecord, BodyMetricSyncStatus>(
  offlineDb.bodyMetricMirror,
  'synced',
)

function row(overrides: Partial<BodyMetricMirrorRecord> = {}): BodyMetricMirrorRecord {
  return {
    clientUuid: 'c-1',
    serverId: null,
    recordDate: '2026-07-01',
    weight: 70,
    height: 175,
    bodyFat: null,
    activityLevel: null,
    bmr: null,
    tdee: null,
    targetCalories: null,
    goalType: null,
    calorieOffset: null,
    syncStatus: 'pending_create',
    ...overrides,
  }
}

describe('createMirrorTableHelpers：localRevision compare-and-set', () => {
  beforeEach(async () => {
    await offlineDb.bodyMetricMirror.clear()
  })

  describe('beginMutation／applyIfCurrent（線上直送）', () => {
    it('beginMutation 把版本 +1 並回傳；列不存在回傳 null；舊資料（無版本）從 0 起算', async () => {
      await offlineDb.bodyMetricMirror.put(row({ serverId: 9, syncStatus: 'synced' }))

      expect(await helpers.beginMutation('c-1')).toBe(1)
      expect(await helpers.beginMutation('c-1')).toBe(2)
      expect(await helpers.beginMutation('missing')).toBeNull()
    })

    it('版本仍相符才寫入回應並保留版本', async () => {
      await offlineDb.bodyMetricMirror.put(row({ serverId: 9, syncStatus: 'synced' }))
      const revision = (await helpers.beginMutation('c-1'))!

      const outcome = await helpers.applyIfCurrent(
        'c-1',
        revision,
        row({ serverId: 9, weight: 69, syncStatus: 'synced' }),
      )

      expect(outcome).toBe('applied')
      expect(await offlineDb.bodyMetricMirror.get('c-1')).toMatchObject({
        weight: 69,
        localRevision: revision,
      })
    })

    it('兩個重疊請求亂序回應：較舊請求的回應被判過期，較新的才套用（M-013／M-014）', async () => {
      await offlineDb.bodyMetricMirror.put(row({ serverId: 9, syncStatus: 'synced' }))
      const first = (await helpers.beginMutation('c-1'))!
      const second = (await helpers.beginMutation('c-1'))!

      const secondOutcome = await helpers.applyIfCurrent(
        'c-1',
        second,
        row({ serverId: 9, weight: 68 }),
      )
      const firstOutcome = await helpers.applyIfCurrent(
        'c-1',
        first,
        row({ serverId: 9, weight: 71 }),
      )

      expect(secondOutcome).toBe('applied')
      expect(firstOutcome).toBe('superseded')
      expect((await offlineDb.bodyMetricMirror.get('c-1'))?.weight).toBe(68)
    })

    it('等待回應期間這一列被刪除：回應不會讓已刪除的列復活', async () => {
      await offlineDb.bodyMetricMirror.put(row({ serverId: 9, syncStatus: 'synced' }))
      const revision = (await helpers.beginMutation('c-1'))!
      await helpers.removeRecord('c-1')

      const outcome = await helpers.applyIfCurrent(
        'c-1',
        revision,
        row({ serverId: 9, weight: 69 }),
      )

      expect(outcome).toBe('gone')
      expect(await offlineDb.bodyMetricMirror.get('c-1')).toBeUndefined()
    })
  })

  describe('markSyncedIfRevisionUnchanged（草稿推送）', () => {
    const options = {
      idPatch: { serverId: 55 } as Partial<BodyMetricMirrorRecord>,
      supersededStatus: (current: BodyMetricMirrorRecord): BodyMetricSyncStatus =>
        current.syncStatus === 'pending_delete' ? 'pending_delete' : 'pending_update',
    }

    it('版本未變：套用伺服器回應並標成 synced', async () => {
      const pushed = row({ localRevision: 3 })
      await offlineDb.bodyMetricMirror.put(pushed)

      const outcome = await helpers.markSyncedIfRevisionUnchanged(
        pushed,
        { serverId: 55, bmr: 1600 },
        options,
      )

      expect(outcome).toBe('applied')
      expect(await offlineDb.bodyMetricMirror.get('c-1')).toMatchObject({
        serverId: 55,
        bmr: 1600,
        syncStatus: 'synced',
        localRevision: 3,
      })
    })

    it('推送期間使用者又編輯：只帶入 serverId，保留較新的本機內容並回到 pending_update（M-003）', async () => {
      const pushed = row({ localRevision: 3, weight: 70 })
      await offlineDb.bodyMetricMirror.put({ ...pushed, weight: 66, localRevision: 4 }) // 推送中的新編輯

      const outcome = await helpers.markSyncedIfRevisionUnchanged(
        pushed,
        { serverId: 55, bmr: 1600 },
        options,
      )

      expect(outcome).toBe('superseded')
      expect(await offlineDb.bodyMetricMirror.get('c-1')).toMatchObject({
        serverId: 55,
        weight: 66,
        bmr: null,
        syncStatus: 'pending_update',
        localRevision: 4,
      })
    })

    it('推送期間使用者刪除（已 serverId 的列被標 pending_delete）：保留刪除意圖', async () => {
      const pushed = row({ serverId: 55, localRevision: 3, syncStatus: 'pending_update' })
      await offlineDb.bodyMetricMirror.put({
        ...pushed,
        syncStatus: 'pending_delete',
        localRevision: 4,
      })

      const outcome = await helpers.markSyncedIfRevisionUnchanged(pushed, { bmr: 1600 }, options)

      expect(outcome).toBe('superseded')
      expect((await offlineDb.bodyMetricMirror.get('c-1'))?.syncStatus).toBe('pending_delete')
    })

    it('推送期間這一列已被整列刪除（從未同步的草稿被使用者刪掉）：回傳 gone，不寫入', async () => {
      const pushed = row({ localRevision: 3 })

      const outcome = await helpers.markSyncedIfRevisionUnchanged(pushed, { serverId: 55 }, options)

      expect(outcome).toBe('gone')
      expect(await offlineDb.bodyMetricMirror.get('c-1')).toBeUndefined()
    })
  })
})
