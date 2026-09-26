import { describe, expect, it } from 'vitest'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { mirrorToExerciseItem } from './mirrorToItem'
import type { ExerciseCatalogMirrorRecord } from './types'

function record(overrides: Partial<ExerciseCatalogMirrorRecord> = {}): ExerciseCatalogMirrorRecord {
  return {
    clientUuid: 'ex-1',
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
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('mirrorToExerciseItem', () => {
  it('id 用 clientUuid 雜湊出的穩定合成負數 id，跟 localIdFromClientUuid 一致', () => {
    const item = mirrorToExerciseItem(record())
    expect(item.id).toBe(localIdFromClientUuid('ex-1'))
    expect(item.id).toBeLessThan(0)
  })

  it('欄位一對一轉換（camelCase → snake_case）', () => {
    const item = mirrorToExerciseItem(record())
    expect(item).toMatchObject({
      client_uuid: 'ex-1',
      name: '臥推',
      part: '胸',
      exercise_type: '槓鈴',
      description: null,
      is_public: true,
      creator_id: null,
      parent_id: null,
      image_url: null,
      updated_at: '2026-01-01T00:00:00Z',
    })
  })
})
