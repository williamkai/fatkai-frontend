import { describe, expect, it } from 'vitest'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { expandCategoryLocalIds } from './categoryTree'
import type { FinanceCategoryMirrorRecord } from './types'

function record(overrides: Partial<FinanceCategoryMirrorRecord>): FinanceCategoryMirrorRecord {
  return {
    clientUuid: 'x',
    serverId: null,
    name: 'n',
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

describe('expandCategoryLocalIds', () => {
  const all = [
    record({ clientUuid: 'parent', serverId: 1 }),
    record({ clientUuid: 'child-a', parentClientUuid: 'parent' }),
    record({ clientUuid: 'child-b', serverId: 3, parentServerId: 1 }),
    record({ clientUuid: 'other', serverId: 4 }),
  ]

  it('父分類展開成自己加所有子分類（含以 parentServerId 關聯者）', () => {
    expect(expandCategoryLocalIds(localIdFromClientUuid('parent'), all)).toEqual(
      new Set(['parent', 'child-a', 'child-b'].map(localIdFromClientUuid)),
    )
  })

  it('子分類或沒有子分類的分類只回傳自己', () => {
    expect(expandCategoryLocalIds(localIdFromClientUuid('child-a'), all)).toEqual(
      new Set([localIdFromClientUuid('child-a')]),
    )
    expect(expandCategoryLocalIds(localIdFromClientUuid('other'), all)).toEqual(
      new Set([localIdFromClientUuid('other')]),
    )
  })
})
