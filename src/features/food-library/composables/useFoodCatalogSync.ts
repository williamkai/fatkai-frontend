/**
 * 實作已收斂進 offline/catalogStack.ts（見該檔案開頭說明），這裡只維持原本的 composable 名稱與
 * 匯出型別，讓 auto-import／既有呼叫端不用改。
 */
import type { UseCatalogSyncReturn } from '@/offline/mirror/createCatalogOfflineStack'
import { foodCatalogStack } from '../offline/catalogStack'
import type { FoodCatalogMirrorRecord, OfflineFoodInput } from '../offline/types'

export type UseFoodCatalogSyncReturn = UseCatalogSyncReturn<
  FoodCatalogMirrorRecord,
  OfflineFoodInput
>

export const useFoodCatalogSync = foodCatalogStack.useCatalogSync
