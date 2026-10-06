import { describe, expect, it } from 'vitest'
import {
  isMineRecord,
  keywordRank,
  sortCatalogLocalList,
  type CatalogLocalSortOptions,
} from './catalogLocalList'
import type { CatalogScopeRecord } from './catalogScope'

interface Item {
  client_uuid: string
  name: string
  updated_at?: string | null
}

const records: CatalogScopeRecord[] = [
  { clientUuid: 'mine', serverId: 1, isPublic: false, creatorId: 5, parentId: null },
  { clientUuid: 'other-a', serverId: 2, isPublic: true, creatorId: 1, parentId: null },
  { clientUuid: 'other-b', serverId: 3, isPublic: true, creatorId: 1, parentId: null },
  { clientUuid: 'system', serverId: 4, isPublic: true, creatorId: null, parentId: null },
  { clientUuid: 'draft', serverId: null, isPublic: true, creatorId: null, parentId: null },
]

const items: Item[] = [
  { client_uuid: 'other-a', name: '炸雞', updated_at: '2026-01-02' },
  { client_uuid: 'mine', name: '我的炸雞', updated_at: '2026-01-01' },
  { client_uuid: 'other-b', name: '雞', updated_at: '2026-01-02' },
  { client_uuid: 'system', name: '雞湯', updated_at: '2026-01-03' },
]

function sort(overrides: Partial<CatalogLocalSortOptions<Item>> = {}): string[] {
  return sortCatalogLocalList(items, {
    recordByClientUuid: new Map(records.map((r) => [r.clientUuid, r])),
    currentUserId: 5,
    scope: 'smart',
    order: 'desc',
    mineFirst: undefined,
    compare: null,
    isDefaultSort: true,
    loadedKeyword: '',
    enableRelevance: false,
    ...overrides,
  }).map((item) => item.name)
}

describe('sortCatalogLocalList（對齊後端 apply_order）', () => {
  it('預設：我的 > 他人 > 系統內建（creatorId 為 null），同層 updated_at 新到舊，同時間以伺服器 id 由大到小', () => {
    expect(sort()).toEqual(['我的炸雞', '雞', '炸雞', '雞湯'])
  })

  it('mine_first=false：不置頂，全部依 updated_at', () => {
    expect(sort({ mineFirst: false })).toEqual(['雞湯', '雞', '炸雞', '我的炸雞'])
  })

  it('public／unused_public 範圍不套用我的優先', () => {
    expect(sort({ scope: 'public' })).toEqual(['雞湯', '雞', '炸雞', '我的炸雞'])
    expect(sort({ scope: 'unused_public' })).toEqual(['雞湯', '雞', '炸雞', '我的炸雞'])
  })

  it('預設排序且有關鍵字：完全符合 > 開頭符合 > 包含，放在我的優先之後；系統內建仍排最後', () => {
    expect(sort({ loadedKeyword: '雞', enableRelevance: true })).toEqual([
      '我的炸雞',
      '雞',
      '炸雞',
      '雞湯',
    ])
  })

  it('明確選其他排序欄位時不套用相關度', () => {
    const byName = (a: Item, b: Item): number => a.name.localeCompare(b.name)
    const result = sort({
      loadedKeyword: '雞',
      enableRelevance: true,
      isDefaultSort: false,
      compare: byName,
      mineFirst: false,
      order: 'asc',
    })
    expect(result).toEqual([...result].sort((a, b) => a.localeCompare(b)))
  })

  it('updated_at 缺值當最舊，不會噴例外', () => {
    const result = sortCatalogLocalList(
      [
        { client_uuid: 'other-a', name: 'A', updated_at: null },
        { client_uuid: 'other-b', name: 'B', updated_at: '2026-01-01' },
      ],
      {
        recordByClientUuid: new Map(records.map((r) => [r.clientUuid, r])),
        currentUserId: 5,
        scope: 'all',
        order: 'desc',
        mineFirst: false,
        compare: null,
        isDefaultSort: true,
        loadedKeyword: '',
        enableRelevance: false,
      },
    )
    expect(result.map((item) => item.name)).toEqual(['B', 'A'])
  })
})

describe('isMineRecord', () => {
  it('我建立的、未同步草稿算我的；系統內建（已同步且 creatorId 為 null）不算', () => {
    const byId = new Map(records.map((r) => [r.clientUuid, r]))
    expect(isMineRecord(byId.get('mine'), 5)).toBe(true)
    // 私人項目不依賴 currentUserId（使用者 id 可能尚未就緒）
    expect(isMineRecord(byId.get('mine'), undefined)).toBe(true)
    expect(isMineRecord(byId.get('draft'), 5)).toBe(true)
    expect(isMineRecord(byId.get('system'), 5)).toBe(false)
    expect(isMineRecord(byId.get('other-a'), undefined)).toBe(false)
    expect(isMineRecord(undefined, 5)).toBe(false)
  })
})

describe('keywordRank', () => {
  it('依名稱完全／開頭／包含／其他分級，大小寫不敏感', () => {
    expect(keywordRank('Chicken', 'chicken')).toBe(0)
    expect(keywordRank('Chicken Breast', 'chicken')).toBe(1)
    expect(keywordRank('Fried Chicken', 'chicken')).toBe(2)
    expect(keywordRank('Beef', 'chicken')).toBe(3)
  })
})
