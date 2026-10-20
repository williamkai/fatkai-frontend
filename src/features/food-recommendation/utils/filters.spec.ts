import { describe, expect, it } from 'vitest'
import { buildFilters, groupVendorsByChannel, toggleLimited } from './filters'

describe('buildFilters', () => {
  it('全部為空時回傳 undefined，請求不帶 filters', () => {
    expect(
      buildFilters({ excludeAllergens: [], vendorIds: [], channels: [], excludeCategoryIds: [] }),
    ).toBeUndefined()
  })

  it('只送出有選的欄位，並對應到後端欄位名', () => {
    expect(
      buildFilters({
        excludeAllergens: ['milk', 'egg'],
        vendorIds: [3],
        channels: [],
        excludeCategoryIds: [7],
      }),
    ).toEqual({ exclude_allergens: ['milk', 'egg'], vendor_ids: [3], exclude_category_ids: [7] })
  })

  it('Channel 只包含，對應 channels', () => {
    expect(
      buildFilters({
        excludeAllergens: [],
        vendorIds: [],
        channels: ['supermarket'],
        excludeCategoryIds: [],
      }),
    ).toEqual({ channels: ['supermarket'] })
  })
})

describe('toggleLimited', () => {
  it('勾選加入、取消移除', () => {
    expect(toggleLimited([1], 2, true, 10)).toEqual([1, 2])
    expect(toggleLimited([1, 2], 1, false, 10)).toEqual([2])
  })

  it('已達上限時不再新增，但仍可取消', () => {
    const full = [1, 2, 3]
    expect(toggleLimited(full, 4, true, 3)).toEqual(full)
    expect(toggleLimited(full, 3, false, 3)).toEqual([1, 2])
  })
})

describe('groupVendorsByChannel', () => {
  const labels = [
    { value: 'convenience_store', label: '便利商店' },
    { value: 'supermarket', label: '超市' },
  ]

  it('依通路選項順序分組，空的通路略過，組內依 sort_order', () => {
    const groups = groupVendorsByChannel(
      [
        { id: 1, name: '全聯', channel: 'supermarket', sort_order: 1 },
        { id: 2, name: '7-11', channel: 'convenience_store', sort_order: 2 },
        { id: 3, name: '全家', channel: 'convenience_store', sort_order: 1 },
      ],
      labels,
    )
    expect(groups.map((g) => g.label)).toEqual(['便利商店', '超市'])
    expect(groups[0]?.vendors.map((v) => v.id)).toEqual([3, 2])
  })

  it('找不到標籤的通路退回代碼並排在最後', () => {
    const groups = groupVendorsByChannel(
      [{ id: 1, name: 'X', channel: 'mystery', sort_order: 1 }],
      labels,
    )
    expect(groups).toEqual([
      { channel: 'mystery', label: 'mystery', vendors: [{ id: 1, name: 'X' }] },
    ])
  })
})
