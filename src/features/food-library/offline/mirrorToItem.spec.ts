import { describe, expect, it } from 'vitest'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { mirrorToFoodItem } from './mirrorToItem'
import type { FoodCatalogMirrorRecord } from './types'

function record(overrides: Partial<FoodCatalogMirrorRecord> = {}): FoodCatalogMirrorRecord {
  return {
    clientUuid: 'food-1',
    serverId: 20,
    name: '雞胸肉',
    brand: null,
    description: null,
    servingAmount: 100,
    servingUnit: 'g',
    totalServings: 1,
    calories: 165,
    protein: 31,
    fat: 3.6,
    carbohydrates: 0,
    saturatedFat: null,
    transFat: null,
    sugar: null,
    fiber: null,
    sodium: 74,
    isPublic: true,
    creatorId: null,
    parentId: null,
    imageUrl: null,
    syncStatus: 'synced',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('mirrorToFoodItem', () => {
  it('id 一律用 clientUuid 雜湊出的穩定合成負數 id，跟 serverId 是否存在無關', () => {
    const synced = mirrorToFoodItem(record({ serverId: 20 }))
    expect(synced.id).toBe(localIdFromClientUuid('food-1'))
    expect(synced.id).toBeLessThan(0)

    const draft = mirrorToFoodItem(record({ serverId: null }))
    expect(draft.id).toBe(localIdFromClientUuid('food-1'))
  })

  it('display_title 有品牌時前綴品牌，沒有時只顯示名稱', () => {
    expect(mirrorToFoodItem(record({ brand: null })).display_title).toBe('雞胸肉')
    expect(mirrorToFoodItem(record({ brand: '測試品牌' })).display_title).toBe('測試品牌 雞胸肉')
  })

  it('欄位一對一轉換（camelCase → snake_case）', () => {
    const item = mirrorToFoodItem(record())
    expect(item).toMatchObject({
      client_uuid: 'food-1',
      name: '雞胸肉',
      brand: null,
      description: null,
      serving_amount: 100,
      serving_unit: 'g',
      total_servings: 1,
      calories: 165,
      protein: 31,
      fat: 3.6,
      carbohydrates: 0,
      saturated_fat: null,
      trans_fat: null,
      sugar: null,
      fiber: null,
      sodium: 74,
      is_public: true,
      creator_id: null,
      parent_id: null,
      image_url: null,
      updated_at: '2026-01-01T00:00:00Z',
    })
  })
})
