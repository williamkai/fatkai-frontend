import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'

import { offlineDb } from '@/offline/storage/db'
import {
  readReferenceMirror,
  replaceReferenceMirror,
  type FoodReferenceSnapshot,
} from './referenceData'

const snapshot = (names: string[]): FoodReferenceSnapshot => ({
  vendors: names.map((name, index) => ({
    id: index + 1,
    code: `v${index + 1}`,
    name,
    channel: 'convenience_store',
    channel_label: '超商',
    sort_order: index,
    is_active: true,
  })),
  categories: [{ id: 1, code: 'drink', name: '飲料', sort_order: 1, is_active: true }],
  options: {
    allergens: [{ value: 'milk', label: '牛奶' }],
    vendor_channels: [{ value: 'convenience_store', label: '超商' }],
  },
})

describe('廠商／分類鏡像', () => {
  beforeEach(async () => {
    await offlineDb.foodVendorMirror.clear()
    await offlineDb.foodCategoryMirror.clear()
    await offlineDb.foodOptionMirror.clear()
  })

  it('整份取代：後端已移除的項目不會殘留在本地', async () => {
    await replaceReferenceMirror(snapshot(['全家', '7-11']))
    await replaceReferenceMirror(snapshot(['全家']))

    const result = await readReferenceMirror()
    expect(result.vendors.map((vendor) => vendor.name)).toEqual(['全家'])
    expect(result.categories.map((category) => category.name)).toEqual(['飲料'])
    expect(result.options.allergens).toEqual([{ value: 'milk', label: '牛奶' }])
    expect(result.options.vendor_channels).toEqual([{ value: 'convenience_store', label: '超商' }])
  })

  it('讀取時依 sort_order 排序，並還原通路與中文標籤', async () => {
    await replaceReferenceMirror(snapshot(['乙', '甲']))
    const result = await readReferenceMirror()
    expect(result.vendors.map((vendor) => vendor.name)).toEqual(['乙', '甲'])
    expect(result.vendors[0]).toMatchObject({ channel: 'convenience_store', channel_label: '超商' })
  })

  it('鏡像是空的時回傳空清單，不報錯', async () => {
    const result = await readReferenceMirror()
    expect(result).toEqual({
      vendors: [],
      categories: [],
      options: { allergens: [], vendor_channels: [] },
    })
  })
})
