import { localIdFromClientUuid } from '@/offline/storage/localId'
import type { FoodItem } from '../types'
import type { FoodCatalogMirrorRecord } from './types'

export function mirrorToFoodItem(record: FoodCatalogMirrorRecord): FoodItem {
  const brandPrefix = record.brand ? `${record.brand} ` : ''
  return {
    id: localIdFromClientUuid(record.clientUuid),
    client_uuid: record.clientUuid,
    display_title: `${brandPrefix}${record.name}`,
    name: record.name,
    brand: record.brand,
    description: record.description,
    image_url: record.imageUrl,
    serving_amount: record.servingAmount,
    serving_unit: record.servingUnit,
    total_servings: record.totalServings,
    calories: record.calories,
    protein: record.protein,
    fat: record.fat,
    carbohydrates: record.carbohydrates,
    saturated_fat: record.saturatedFat,
    trans_fat: record.transFat,
    sugar: record.sugar,
    fiber: record.fiber,
    sodium: record.sodium,
    is_public: record.isPublic,
    creator_id: record.creatorId,
    parent_id: record.parentId,
    // 升級前建立的本機草稿沒有下列欄位，補預設值；allergens 缺值是「未知」(null)，不是「沒有」
    vendors: record.vendors ?? [],
    category_id: record.categoryId ?? null,
    category_name: record.categoryName ?? null,
    manufacturer: record.manufacturer ?? null,
    source_label: record.sourceLabel ?? null,
    caffeine: record.caffeine ?? null,
    allergens: record.allergens ?? null,
    updated_at: record.updatedAt,
  }
}
