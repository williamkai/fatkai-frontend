/**
 * 食物庫的廠商／分類／營養選項（過敏原、通路標籤）：選單、篩選與標籤對照用。
 * 本機優先模式（離線、或關閉同步）讀 Dexie 鏡像；線上模式直接打 API，不依賴鏡像是否已建立。
 * 鏡像本身由 syncOrchestrator 連線同步時整份更新（見 offline/registerSync.ts）。
 */
import type { ComputedRef, Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { fetchReferenceFromServer, readReferenceMirror } from '../offline/referenceData'
import type { VendorChannelMap } from '../offline/foodFilters'
import type { FoodCategory, FoodOptionItem, FoodVendor } from '../types'

export interface UseFoodReferenceDataReturn {
  vendors: Ref<FoodVendor[]>
  categories: Ref<FoodCategory[]>
  channelOptions: Ref<FoodOptionItem[]>
  allergenOptions: Ref<FoodOptionItem[]>
  /** 過敏原代碼 → 中文標籤；對不到的代碼由顯示端退回代碼本身 */
  allergenLabels: ComputedRef<Record<string, string>>
  vendorChannelMap: ComputedRef<VendorChannelMap>
  load: () => Promise<void>
}

export function useFoodReferenceData(readLocal: () => boolean): UseFoodReferenceDataReturn {
  const vendors = ref<FoodVendor[]>([])
  const categories = ref<FoodCategory[]>([])
  const channelOptions = ref<FoodOptionItem[]>([])
  const allergenOptions = ref<FoodOptionItem[]>([])

  const apply = (snapshot: Awaited<ReturnType<typeof readReferenceMirror>>): void => {
    vendors.value = snapshot.vendors
    categories.value = snapshot.categories
    channelOptions.value = snapshot.options.vendor_channels
    allergenOptions.value = snapshot.options.allergens
  }

  const loadFromMirror = async (): Promise<void> => {
    try {
      apply(await readReferenceMirror())
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '本機廠商與分類讀取失敗')
    }
  }

  const load = async (): Promise<void> => {
    if (readLocal()) {
      await loadFromMirror()
      return
    }
    try {
      apply(await fetchReferenceFromServer())
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '廠商與分類載入失敗')
    }
  }

  const allergenLabels = computed<Record<string, string>>(() =>
    Object.fromEntries(allergenOptions.value.map((option) => [option.value, option.label])),
  )
  const vendorChannelMap = computed<VendorChannelMap>(
    () => new Map(vendors.value.map((vendor) => [vendor.id, vendor.channel])),
  )

  return {
    vendors,
    categories,
    channelOptions,
    allergenOptions,
    allergenLabels,
    vendorChannelMap,
    load,
  }
}
