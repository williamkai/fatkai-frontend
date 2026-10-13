/**
 * food-library 目錄離線堆疊的唯一組裝點：跟 exercise-library 逐行相同的「目錄快取＋push queue＋
 * pull sync＋sync composable」邏輯，透過 createCatalogOfflineStack 收斂成一份設定，這裡只帶
 * 食物庫特有的欄位映射、API 物件、搜尋條件。同資料夾的 mirrorRepository.ts／pushQueue.ts／
 * pullSync.ts 與 composables/useFoodCatalogSync.ts 只重新匯出這裡組裝好的成員。
 */
import { createCatalogOfflineStack } from '@/offline/mirror/createCatalogOfflineStack'
import { offlineDb } from '@/offline/storage/db'
import { SystemModuleCode } from '@/core/types'
import { foodItemAPI } from '../api'
import type { CreateFoodData, FoodItem, FoodSyncItem, UpdateFoodData } from '../types'
import type { FoodCatalogMirrorRecord, FoodCatalogSyncStatus, OfflineFoodInput } from './types'

export const foodCatalogStack = createCatalogOfflineStack<
  FoodCatalogMirrorRecord,
  OfflineFoodInput,
  FoodSyncItem,
  CreateFoodData,
  UpdateFoodData,
  FoodItem,
  FoodCatalogSyncStatus
>({
  table: offlineDb.foodCatalogMirror,
  module: SystemModuleCode.FOOD_LIB,
  syncModuleKey: 'foodCatalog',
  statuses: {
    pendingCreate: 'pending_create',
    synced: 'synced',
    conflict: 'conflict',
    blocked: 'blocked',
  },
  api: {
    create: foodItemAPI.create,
    update: foodItemAPI.update,
    sync: foodItemAPI.sync,
  },
  toApiCreateData: (draft) => ({
    name: draft.name,
    brand: draft.brand ?? undefined,
    description: draft.description ?? undefined,
    serving_amount: draft.servingAmount,
    serving_unit: draft.servingUnit,
    total_servings: draft.totalServings,
    calories: draft.calories,
    protein: draft.protein,
    fat: draft.fat,
    carbohydrates: draft.carbohydrates,
    saturated_fat: draft.saturatedFat,
    trans_fat: draft.transFat,
    sugar: draft.sugar,
    fiber: draft.fiber,
    sodium: draft.sodium,
    // 2026-10 前建立的草稿沒有這些欄位（升級時草稿會被保留），一律用預設值
    vendor_ids: (draft.vendors ?? []).map((vendor) => vendor.id),
    category_id: draft.categoryId ?? null,
    caffeine: draft.caffeine ?? null,
    allergens: draft.allergens ?? null,
    client_uuid: draft.clientUuid,
  }),
  // 推送期間又被編輯的草稿補送最新內容：欄位與 create 相同，只是沒有 client_uuid
  toApiUpdateData: (draft) => ({
    name: draft.name,
    brand: draft.brand ?? undefined,
    description: draft.description ?? undefined,
    serving_amount: draft.servingAmount,
    serving_unit: draft.servingUnit,
    total_servings: draft.totalServings,
    calories: draft.calories,
    protein: draft.protein,
    fat: draft.fat,
    carbohydrates: draft.carbohydrates,
    saturated_fat: draft.saturatedFat,
    trans_fat: draft.transFat,
    sugar: draft.sugar,
    fiber: draft.fiber,
    sodium: draft.sodium,
    vendor_ids: (draft.vendors ?? []).map((vendor) => vendor.id),
    category_id: draft.categoryId ?? null,
    caffeine: draft.caffeine ?? null,
    allergens: draft.allergens ?? null,
  }),
  toMirrorRecord: (item) => ({
    clientUuid: item.client_uuid,
    serverId: item.id,
    name: item.name,
    brand: item.brand,
    description: item.description,
    servingAmount: item.serving_amount,
    servingUnit: item.serving_unit,
    totalServings: item.total_servings,
    calories: item.calories,
    protein: item.protein,
    fat: item.fat,
    carbohydrates: item.carbohydrates,
    saturatedFat: item.saturated_fat,
    transFat: item.trans_fat,
    sugar: item.sugar,
    fiber: item.fiber,
    sodium: item.sodium,
    isPublic: item.is_public,
    creatorId: item.creator_id,
    parentId: item.parent_id,
    imageUrl: item.image_url ?? null,
    vendors: item.vendors,
    categoryId: item.category_id,
    categoryName: item.category_name,
    manufacturer: item.manufacturer,
    caffeine: item.caffeine,
    allergens: item.allergens,
    sourceLabel: item.source_label,
    updatedAt: item.updated_at,
  }),
  matchesSearch: (record, keyword) =>
    record.name.toLowerCase().includes(keyword) ||
    (record.brand ?? '').toLowerCase().includes(keyword) ||
    // 後端 keyword 也會比對廠商名稱（搜「全家」找得到全家商品），離線行為要一致
    (record.vendors ?? []).some((vendor) => vendor.name.toLowerCase().includes(keyword)),
  // 首次全量同步約 2,400 筆，用後端上限減少往返次數
  perPage: 200,
  syncErrorMessage: '食物庫同步失敗，請稍後再試',
})
