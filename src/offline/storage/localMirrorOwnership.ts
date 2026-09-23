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

async function wipeLocalMirror(): Promise<void> {
  await offlineDb.transaction('rw', offlineDb.tables, async () => {
    await Promise.all(offlineDb.tables.map((table) => table.clear()))
  })
}

/** 登入成功後呼叫（loginSuccess 觸發的當下，不含 refreshSuccess 續期）：跟上次不同使用者才整批重置。 */
export async function ensureLocalMirrorOwnership(userUuid: string): Promise<void> {
  const lastOwner = localStorage.getItem(OWNER_STORAGE_KEY)
  if (lastOwner !== null && lastOwner !== userUuid) {
    await wipeLocalMirror()
    useSyncSettingsStore().resetToDefaults()
    useLocalMirrorPreferenceStore().resetToDefaults()
  }
  localStorage.setItem(OWNER_STORAGE_KEY, userUuid)
}
