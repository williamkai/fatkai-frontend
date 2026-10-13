/**
 * 持久儲存（navigator.storage.persist）：瀏覽器預設把 IndexedDB 視為「盡力而為」，裝置儲存空間吃緊時
 * 可以整批清掉。Local-Only 的財務資料「裝置是唯一副本」，被清掉就無法復原，所以在已安裝的 PWA 且
 * 本機有尚未同步的資料時主動要求持久儲存（S10）。
 *
 * 這只能降低「被動消失」的機率：使用者手動清除網站資料、解除安裝 PWA、換機或遺失裝置仍會遺失，
 * 真正的保護是匯出備份（另列規劃，見 docs/code-review/optimization-backlog.md 的 S10-B）。
 */
import { ref, type Ref } from 'vue'

export type PersistentStorageStatus = 'persisted' | 'not-persisted' | 'unsupported'

/** null＝尚未檢查。模組層級共用，讓啟動流程與設定頁看到同一個結果。 */
const status: Ref<PersistentStorageStatus | null> = ref(null)

function storageManager(): StorageManager | null {
  if (typeof navigator === 'undefined') return null
  const manager = navigator.storage
  return manager && typeof manager.persist === 'function' ? manager : null
}

/** 只查詢目前是否已是持久儲存，不彈出任何要求。 */
export async function checkPersistentStorage(): Promise<PersistentStorageStatus> {
  const manager = storageManager()
  if (!manager) return setStatus('unsupported')
  try {
    return setStatus((await manager.persisted()) ? 'persisted' : 'not-persisted')
  } catch (error) {
    console.warn('[persistentStorage] 無法查詢持久儲存狀態', error)
    return setStatus('not-persisted')
  }
}

/** 已是持久儲存就直接回傳；否則要求一次。瀏覽器可能拒絕（不是錯誤），結果記在共用狀態。 */
export async function requestPersistentStorage(): Promise<PersistentStorageStatus> {
  const manager = storageManager()
  if (!manager) return setStatus('unsupported')
  try {
    if (await manager.persisted()) return setStatus('persisted')
    return setStatus((await manager.persist()) ? 'persisted' : 'not-persisted')
  } catch (error) {
    console.warn('[persistentStorage] 要求持久儲存失敗', error)
    return setStatus('not-persisted')
  }
}

function setStatus(next: PersistentStorageStatus): PersistentStorageStatus {
  status.value = next
  return next
}

export function usePersistentStorageStatus(): Readonly<Ref<PersistentStorageStatus | null>> {
  return status
}

/** 測試用：重置共用狀態 */
export function resetPersistentStorageStatusForTest(): void {
  status.value = null
}
