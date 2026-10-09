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
  { clientUuid: 'own-public', serverId: 5, isPublic: true, creatorId: 5, parentId: null },
]

const items: Item[] = [
  { client_uuid: 'other-a', name: '炸雞', updated_at: '2026-01-02' },
  { client_uuid: 'mine', name: '我的炸雞', updated_at: '2026-01-01' },
  { client_uuid: 'other-b', name: '雞', updated_at: '2026-01-02' },
  { client_uuid: 'system', name: '雞湯', updated_at: '2026-01-03' },
]

function sort(
  overrides: Partial<CatalogLocalSortOptions<Item>> = {},
  list: readonly Item[] = items,
): string[] {
  return sortCatalogLocalList(list, {
    recordByClientUuid: new Map(records.map((r) => [r.clientUuid, r])),
    currentUserId: 5,
    scope: 'all',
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
  it('all：我的 > 他人 > 系統內建（creatorId 為 null），同層 updated_at 新到舊，同時間以伺服器 id 由大到小', () => {
    expect(sort()).toEqual(['我的炸雞', '雞', '炸雞', '雞湯'])
  })

  it('smart：私人優先；自己匯入、他人與系統 Public 一律依更新時間排序', (): void => {
    const imported = {
      client_uuid: 'own-public',
      name: '匯入雞',
      updated_at: '2026-01-04',
    }
    expect(sort({ scope: 'smart' }, [...items, imported])).toEqual([
      '我的炸雞',
      '匯入雞',
      '雞湯',
      '雞',
      '炸雞',
    ])
    expect(sort({ scope: 'smart', order: 'asc' }, [...items, imported])).toEqual([
      '我的炸雞',
      '炸雞',
      '雞',
      '雞湯',
      '匯入雞',
    ])
    expect(sort({ scope: 'smart', mineFirst: false }, [...items, imported])).toEqual([
      '匯入雞',
      '雞湯',
      '雞',
      '炸雞',
      '我的炸雞',
    ])
  })

  it('smart：公開項目相關度不受建立者或 NULL 分層影響', (): void => {
    expect(sort({ scope: 'smart', loadedKeyword: '雞', enableRelevance: true })).toEqual([
      '我的炸雞',
      '雞',
      '雞湯',
      '炸雞',
    ])
  })

  it('smart：未同步草稿維持在私人組，使用者 id 尚未就緒時也相同', (): void => {
    const draft = {
      client_uuid: 'draft',
      name: '草稿雞',
      updated_at: '2026-01-04',
    }
    expect(sort({ scope: 'smart', currentUserId: undefined }, [...items, draft])).toEqual([
      '草稿雞',
      '我的炸雞',
      '雞湯',
      '雞',
      '炸雞',
    ])
  })

  it('all／mine：自己建立的 Public 維持建立者優先', (): void => {
    const own = {
      client_uuid: 'own-public',
      name: '匯入雞',
      updated_at: '2026-01-04',
    }
    expect(sort({ scope: 'all' }, [...items, own])).toEqual([
      '匯入雞',
      '我的炸雞',
      '雞',
      '炸雞',
      '雞湯',
    ])
    expect(sort({ scope: 'mine' }, [items[1]!, own])).toEqual(['匯入雞', '我的炸雞'])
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
