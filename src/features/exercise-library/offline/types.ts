/**
 * 同 food-library 的目錄快取設計（見該檔案同名型別的註解）：`synced` 涵蓋 Pull sync 抓回來的
 * 公開/私人動作，`pending_create` 只發生在離線手打自訂動作（案例 B）。目錄快取本身不支援本機
 * 編輯/刪除既有動作，沒有 pending_update/pending_delete。
 */
export type ExerciseCatalogSyncStatus = 'synced' | 'pending_create' | 'conflict' | 'blocked'

/** 離線手打自訂動作的輸入欄位（案例 B）；比照線上 CreateExerciseData，一律建立為公開項目 */
export interface OfflineExerciseInput {
  name: string
  part: string | null
  exerciseType: string | null
  description: string | null
}

/**
 * Dexie `exercise_catalog_mirror` 表的 row 形狀——本地動作目錄快取，同時身兼「離線手打自訂動作」
 * 的 push queue。`clientUuid` 是每一列從建立那一刻就有、永遠不變的身分，`serverId` 為 null
 * 代表這筆是離線手打、尚未推上去。
 */
export interface ExerciseCatalogMirrorRecord extends OfflineExerciseInput {
  clientUuid: string
  serverId: number | null
  isPublic: boolean
  creatorId: number | null
  parentId: number | null
  imageUrl: string | null
  syncStatus: ExerciseCatalogSyncStatus
}
