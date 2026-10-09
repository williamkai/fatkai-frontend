import { describe, expect, it } from 'vitest'

import { matchesFoodFilters } from './foodFilters'
import type { FoodCatalogMirrorRecord } from './types'

const channels = new Map([
  [1, 'convenience_store'],
  [2, 'convenience_store'],
  [3, 'fast_food'],
])

function record(overrides: Partial<FoodCatalogMirrorRecord> = {}): FoodCatalogMirrorRecord {
  return {
    vendors: [],
    categoryId: null,
    ...overrides,
  } as FoodCatalogMirrorRecord
}

describe('matchesFoodFilters', () => {
  it('沒有任何篩選條件時全部通過', () => {
    expect(matchesFoodFilters(record(), {}, channels)).toBe(true)
  })

  it('vendor_id：食物的廠商中任一筆相符即可（多對多）', () => {
    const food = record({
      vendors: [
        { id: 1, name: '全家' },
        { id: 3, name: '麥當勞' },
      ],
    })
    expect(matchesFoodFilters(food, { vendor_id: 3 }, channels)).toBe(true)
    expect(matchesFoodFilters(food, { vendor_id: 2 }, channels)).toBe(false)
  })

  it('channel：用本地廠商清單的通路對照，任一廠商屬於該通路即可', () => {
    const food = record({ vendors: [{ id: 3, name: '麥當勞' }] })
    expect(matchesFoodFilters(food, { channel: 'fast_food' }, channels)).toBe(true)
    expect(matchesFoodFilters(food, { channel: 'convenience_store' }, channels)).toBe(false)
  })

  it('channel：廠商不在本地清單（例如已停用）時無法判斷通路，不算相符', () => {
    const food = record({ vendors: [{ id: 99, name: '已停用廠商' }] })
    expect(matchesFoodFilters(food, { channel: 'convenience_store' }, channels)).toBe(false)
  })

  it('沒有廠商的食物在任何廠商／通路篩選下都被排除', () => {
    expect(matchesFoodFilters(record(), { vendor_id: 1 }, channels)).toBe(false)
    expect(matchesFoodFilters(record(), { channel: 'convenience_store' }, channels)).toBe(false)
  })

  it('category_id：比對分類，升級前草稿缺欄位視為沒有分類', () => {
    expect(matchesFoodFilters(record({ categoryId: 5 }), { category_id: 5 }, channels)).toBe(true)
    expect(matchesFoodFilters(record({ categoryId: 5 }), { category_id: 6 }, channels)).toBe(false)
    const legacy = { vendors: undefined } as unknown as FoodCatalogMirrorRecord
    expect(matchesFoodFilters(legacy, { category_id: 5 }, channels)).toBe(false)
  })

  it('三種篩選並用時必須全部成立', () => {
    const food = record({ vendors: [{ id: 1, name: '全家' }], categoryId: 5 })
    expect(
      matchesFoodFilters(
        food,
        { vendor_id: 1, channel: 'convenience_store', category_id: 5 },
        channels,
      ),
    ).toBe(true)
    expect(
      matchesFoodFilters(food, { vendor_id: 1, channel: 'fast_food', category_id: 5 }, channels),
    ).toBe(false)
  })
})
