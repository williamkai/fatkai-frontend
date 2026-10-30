/**
 * 實作已收斂進 offline/catalogStack.ts（見該檔案開頭說明），這裡只維持原本的 composable 名稱，
 * 讓 auto-import／既有呼叫端不用改。
 */
import { exerciseCatalogStack } from '../offline/catalogStack'

export const useExerciseCatalogSync = exerciseCatalogStack.useCatalogSync
