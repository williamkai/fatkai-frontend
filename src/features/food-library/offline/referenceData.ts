/**
 * 食物廠商／分類／營養選項（過敏原與通路標籤）的本地鏡像。三者資料量都很小且沒有 /sync 端點，
 * 所以沒有游標：每次連線同步時整份重抓、整份取代（見 registerSync.ts）。僅供下拉選單、篩選與
 * 標籤對照使用；食物本身的顯示用內嵌的 vendors／category_name，不依賴這些表。
 */
import { offlineDb } from '@/offline/storage/db'
import { foodCategoryAPI, foodNutritionOptionsAPI, foodVendorAPI } from '../api'
import type { FoodCategory, FoodNutritionOptions, FoodVendor } from '../types'
import type { FoodCategoryMirrorRecord, FoodVendorMirrorRecord } from './types'

export interface FoodReferenceSnapshot {
  vendors: FoodVendor[]
  categories: FoodCategory[]
  options: FoodNutritionOptions
}

const toVendorRecord = (vendor: FoodVendor): FoodVendorMirrorRecord => ({
  id: vendor.id,
  code: vendor.code,
  name: vendor.name,
  channel: vendor.channel,
  channelLabel: vendor.channel_label,
  sortOrder: vendor.sort_order,
})

const toCategoryRecord = (category: FoodCategory): FoodCategoryMirrorRecord => ({
  id: category.id,
  code: category.code,
  name: category.name,
  sortOrder: category.sort_order,
})

/** 整份取代：先清再寫放在同一個交易，避免讀到清空的中間狀態 */
export async function replaceReferenceMirror(snapshot: FoodReferenceSnapshot): Promise<void> {
  await offlineDb.transaction(
    'rw',
    [offlineDb.foodVendorMirror, offlineDb.foodCategoryMirror, offlineDb.foodOptionMirror],
    async () => {
      await offlineDb.foodVendorMirror.clear()
      await offlineDb.foodVendorMirror.bulkPut(snapshot.vendors.map(toVendorRecord))
      await offlineDb.foodCategoryMirror.clear()
      await offlineDb.foodCategoryMirror.bulkPut(snapshot.categories.map(toCategoryRecord))
      await offlineDb.foodOptionMirror.clear()
      await offlineDb.foodOptionMirror.bulkPut([
        { kind: 'allergens', items: snapshot.options.allergens },
        { kind: 'vendor_channels', items: snapshot.options.vendor_channels },
      ])
    },
  )
}

/** 從本地鏡像還原；鏡像裡的清單都只含啟用中的項目（來源就是後端的 active 清單） */
export async function readReferenceMirror(): Promise<FoodReferenceSnapshot> {
  const [vendorRows, categoryRows, optionRows] = await Promise.all([
    offlineDb.foodVendorMirror.toArray(),
    offlineDb.foodCategoryMirror.toArray(),
    offlineDb.foodOptionMirror.toArray(),
  ])
  const optionItems = (kind: 'allergens' | 'vendor_channels') =>
    optionRows.find((row) => row.kind === kind)?.items ?? []
  return {
    vendors: vendorRows
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
      .map((row) => ({
        id: row.id,
        code: row.code,
        name: row.name,
        channel: row.channel,
        channel_label: row.channelLabel,
        sort_order: row.sortOrder,
        is_active: true,
      })),
    categories: categoryRows
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
      .map((row) => ({
        id: row.id,
        code: row.code,
        name: row.name,
        sort_order: row.sortOrder,
        is_active: true,
      })),
    options: {
      allergens: optionItems('allergens'),
      vendor_channels: optionItems('vendor_channels'),
    },
  }
}

/** 向伺服器抓三份清單；任一失敗就整個丟出，不寫入半套資料 */
export async function fetchReferenceFromServer(): Promise<FoodReferenceSnapshot> {
  const [vendorRes, categoryRes, optionsRes] = await Promise.all([
    foodVendorAPI.list(),
    foodCategoryAPI.list(),
    foodNutritionOptionsAPI.get(),
  ])
  if (!vendorRes.result || !vendorRes.data) throw new Error(vendorRes.message || '廠商清單載入失敗')
  if (!categoryRes.result || !categoryRes.data) {
    throw new Error(categoryRes.message || '分類清單載入失敗')
  }
  if (!optionsRes.result || !optionsRes.data) {
    throw new Error(optionsRes.message || '營養選項載入失敗')
  }
  return {
    vendors: vendorRes.data,
    categories: categoryRes.data,
    options: optionsRes.data.nutrition,
  }
}

/** 連線同步用：整份重抓並取代本地鏡像 */
export async function refreshReferenceMirror(): Promise<void> {
  await replaceReferenceMirror(await fetchReferenceFromServer())
}
