/**
 * 偵測「這台裝置現有的本機資料／偏好設定是不是屬於現在登入的這個人」。所有 mirror 表（body metric/
 * diet/workout/finance/food/exercise…）都沒有 userId 欄位、且是全裝置共用同一個 Dexie 實例，
 * `syncSettingsStore`／`localMirrorPreferenceStore` 也都是裝置層級、不分帳號的 localStorage 偏好——
 * A 登出後 B 在同一台裝置登入，會直接讀到 A 留下的本機資料，也會沿用 A 的同步開關、略過新手精靈。
 * 用一個獨立於 Dexie、獨立於 authStore persist 的 localStorage key 記錄「上次是誰的本機資料」——
 * 這個 key 故意不被 `authStore.logout()` 清掉，這樣同一人登出再登入時本機資料與偏好設定原封不動保留
 * （記帳理財 Local-Only 模式就是靠這個持久性才有意義），只有換了不同使用者登入才整批重置回乾淨狀態。
 */
import { useLocalMirrorPreferenceStore } from '@/stores/localMirrorPreference'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import { offlineDb } from '@/offline/storage/db'

const OWNER_STORAGE_KEY = 'william-local-mirror-owner'

/** 前一位使用者在這台裝置上「換帳號登入後會被清掉」的資料概況 */
export interface UnsyncedLocalDataSummary {
  /** 尚未同步的列數：pending_*（等待送出）、conflict／blocked（被伺服器拒絕）；
   *  財務 Local-Only 模式的資料從未推送，同樣算在內——這些只存在這台裝置，清掉就無法復原 */
  total: number
}

/** 換帳號確認：回傳 true 才繼續清空並登入；false 代表使用者取消（本機資料與記錄的擁有者都不動） */
export type ConfirmLocalDataWipe = (summary: UnsyncedLocalDataSummary) => Promise<boolean>

export type LocalMirrorOwnershipResult = 'ready' | 'cancelled'

async function wipeLocalMirror(): Promise<void> {
  await offlineDb.transaction('rw', offlineDb.tables, async () => {
    await Promise.all(offlineDb.tables.map((table) => table.clear()))
  })
}

async function isLocalMirrorEmpty(): Promise<boolean> {
  for (const table of offlineDb.tables) {
    if ((await table.count()) > 0) return false
  }
  return true
}

/** 統計所有鏡像表中尚未同步的列（有 syncStatus 索引、且不是 synced 的列）。 */
export async function summarizeUnsyncedLocalData(): Promise<UnsyncedLocalDataSummary> {
  let total = 0
  for (const table of offlineDb.tables) {
    if (!table.schema.idxByName['syncStatus']) continue
    total += await table.where('syncStatus').notEqual('synced').count()
  }
  return { total }
}

/**
 * 登入成功後呼叫（loginSuccess 觸發的當下，不含 refreshSuccess 續期）：跟上次不同使用者才整批重置。
 *
 * 換帳號且前一位在這台裝置還有未同步／僅存本機的資料時，若呼叫端提供 `confirmWipe`，先讓使用者確認
 * （S8）；回傳 false 就中止：不清空、不更新擁有者，結果為 'cancelled'，呼叫端須負責撤銷剛建立的登入。
 * 沒有提供 `confirmWipe` 時維持原行為，直接清空。
 */
export async function ensureLocalMirrorOwnership(
  userUuid: string,
  confirmWipe?: ConfirmLocalDataWipe,
): Promise<LocalMirrorOwnershipResult> {
  const lastOwner = localStorage.getItem(OWNER_STORAGE_KEY)
  // lastOwner 為 null 但 Dexie 已有資料：擁有者未知（舊版升級／標記被單獨清除），視同換帳號處理
  const unknownOwnerWithData = lastOwner === null && !(await isLocalMirrorEmpty())
  if ((lastOwner !== null && lastOwner !== userUuid) || unknownOwnerWithData) {
    if (confirmWipe) {
      const summary = await summarizeUnsyncedLocalData()
      if (summary.total > 0 && !(await confirmWipe(summary))) return 'cancelled'
    }
    await wipeLocalMirror()
    useSyncSettingsStore().resetToDefaults()
    useLocalMirrorPreferenceStore().resetToDefaults()
  }
  localStorage.setItem(OWNER_STORAGE_KEY, userUuid)
  return 'ready'
}
