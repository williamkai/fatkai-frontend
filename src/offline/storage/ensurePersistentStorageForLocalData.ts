/**
 * 啟動／登入後呼叫：只有「已安裝的 PWA」且「本機有尚未同步（含財務 Local-Only）的資料」才要求持久儲存，
 * 一般瀏覽器分頁與沒有本機資料的裝置不打擾（S10）。
 */
import { isPwaStandaloneNow } from '@/core/device/useIsPwaStandalone'
import { summarizeUnsyncedLocalData } from '@/offline/storage/localMirrorOwnership'
import {
  requestPersistentStorage,
  type PersistentStorageStatus,
} from '@/offline/storage/persistentStorage'

export async function ensurePersistentStorageForLocalData(): Promise<PersistentStorageStatus | null> {
  if (!isPwaStandaloneNow()) return null
  const { total } = await summarizeUnsyncedLocalData()
  if (total === 0) return null
  return requestPersistentStorage()
}
