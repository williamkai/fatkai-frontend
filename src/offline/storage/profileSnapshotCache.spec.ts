import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import type { UserProfile } from '@/features/user/types'
import { offlineDb } from '@/offline/storage/db'
import { readProfileSnapshot, writeProfileSnapshot } from '@/offline/storage/profileSnapshotCache'

function createProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    nickname: '威廉',
    purpose: null,
    gender: 'M',
    birthday: '1994-08-20',
    avatar_url: null,
    carbs_ratio: 50,
    protein_ratio: 20,
    fat_ratio: 30,
    goal_type: 'cut',
    calorie_offset: -500,
    target_weight_kg: 70,
    ...overrides,
  }
}

describe('profileSnapshotCache', () => {
  beforeEach(async () => {
    await offlineDb.profileSnapshot.clear()
  })

  it('writeProfileSnapshot 只存離線計算需要的欄位，readProfileSnapshot 可讀回', async () => {
    await writeProfileSnapshot('u-1', createProfile())

    const snapshot = await readProfileSnapshot('u-1')

    expect(snapshot).toEqual({
      userUuid: 'u-1',
      gender: 'M',
      birthday: '1994-08-20',
      goalType: 'cut',
      calorieOffset: -500,
      proteinRatio: 20,
      fatRatio: 30,
      carbsRatio: 50,
      targetWeightKg: 70,
      nickname: '威廉',
      purpose: null,
    })
  })

  it('profile 為 null 時略過寫入，保留既有快取', async () => {
    await writeProfileSnapshot('u-1', createProfile())

    await writeProfileSnapshot('u-1', null)

    const snapshot = await readProfileSnapshot('u-1')
    expect(snapshot?.gender).toBe('M')
  })

  it('尚未寫入過的 userUuid 讀取回傳 null', async () => {
    expect(await readProfileSnapshot('unknown-user')).toBeNull()
  })

  it('不同使用者的快取互不影響', async () => {
    await writeProfileSnapshot('u-1', createProfile({ gender: 'M' }))
    await writeProfileSnapshot('u-2', createProfile({ gender: 'F' }))

    expect((await readProfileSnapshot('u-1'))?.gender).toBe('M')
    expect((await readProfileSnapshot('u-2'))?.gender).toBe('F')
  })
})
