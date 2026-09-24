import { describe, expect, it } from 'vitest'
import {
  resolveCatalogScopeClientUuids,
  type CatalogScope,
  type CatalogScopeRecord,
} from './catalogScope'

const records: CatalogScopeRecord[] = [
  { clientUuid: 'my-fork', serverId: 101, isPublic: false, creatorId: 5, parentId: 50 },
  { clientUuid: 'forked-source', serverId: 50, isPublic: true, creatorId: 1, parentId: null },
  { clientUuid: 'other-public', serverId: 60, isPublic: true, creatorId: 1, parentId: null },
  { clientUuid: 'my-old-public', serverId: 70, isPublic: true, creatorId: 5, parentId: null },
  { clientUuid: 'draft-mine', serverId: null, isPublic: true, creatorId: null, parentId: null },
]

describe('resolveCatalogScopeClientUuids', () => {
  it.each<[CatalogScope, string[]]>([
    ['mine', ['my-fork', 'my-old-public', 'draft-mine']],
    ['all', ['my-fork', 'forked-source', 'other-public', 'my-old-public', 'draft-mine']],
    ['smart', ['my-fork', 'other-public', 'my-old-public', 'draft-mine']],
  ])('套用 %s scope 並排除已 fork 的來源', (scope, expected) => {
    expect([...resolveCatalogScopeClientUuids(records, scope, 5)].sort()).toEqual(expected.sort())
  })

  it('缺少目前使用者 id 時不把舊的自建公開項目誤認為 mine', () => {
    expect([...resolveCatalogScopeClientUuids(records, 'mine', undefined)].sort()).toEqual(
      ['my-fork', 'draft-mine'].sort(),
    )
  })
})
