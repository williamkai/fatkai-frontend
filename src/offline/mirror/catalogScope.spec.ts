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

  it('public：只回公開項目（含自己建立的），不含私人', () => {
    expect([...resolveCatalogScopeClientUuids(records, 'public', 5)].sort()).toEqual(
      ['forked-source', 'other-public', 'my-old-public', 'draft-mine'].sort(),
    )
  })

  it('unused_public：排除已 fork 與本機紀錄已引用過的公開來源', () => {
    expect([...resolveCatalogScopeClientUuids(records, 'unused_public', 5, new Set([60]))]).toEqual(
      ['my-old-public'],
    )
    expect([...resolveCatalogScopeClientUuids(records, 'unused_public', 5)].sort()).toEqual(
      ['other-public', 'my-old-public'].sort(),
    )
  })

  it('缺少目前使用者 id 時不把舊的自建公開項目誤認為 mine', () => {
    expect([...resolveCatalogScopeClientUuids(records, 'mine', undefined)].sort()).toEqual(
      ['my-fork', 'draft-mine'].sort(),
    )
  })

  describe('L-075：creatorId 為 null 的已同步公開項目（系統內建、原建立者已刪除）屬公開集合，不是「我的」', () => {
    const withSystemRow: CatalogScopeRecord[] = [
      ...records,
      {
        clientUuid: 'system-public',
        serverId: 80,
        isPublic: true,
        creatorId: null,
        parentId: null,
      },
    ]

    it.each<[CatalogScope, string[]]>([
      ['mine', ['my-fork', 'my-old-public', 'draft-mine']],
      [
        'all',
        [
          'my-fork',
          'forked-source',
          'other-public',
          'my-old-public',
          'draft-mine',
          'system-public',
        ],
      ],
      ['smart', ['my-fork', 'other-public', 'my-old-public', 'draft-mine', 'system-public']],
    ])('%s scope', (scope, expected) => {
      expect([...resolveCatalogScopeClientUuids(withSystemRow, scope, 5)].sort()).toEqual(
        expected.sort(),
      )
    })

    it('系統項目已被我 fork 後，smart 不再列出來源，只留我的 fork', () => {
      const forked: CatalogScopeRecord[] = [
        ...withSystemRow,
        {
          clientUuid: 'fork-of-system',
          serverId: 200,
          isPublic: false,
          creatorId: 5,
          parentId: 80,
        },
      ]

      const smart = [...resolveCatalogScopeClientUuids(forked, 'smart', 5)]

      expect(smart).toContain('fork-of-system')
      expect(smart).not.toContain('system-public')
    })
  })
})
