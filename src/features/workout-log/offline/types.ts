export type WorkoutSyncStatus =
  | 'synced'
  | 'pending_create'
  | 'pending_update'
  | 'pending_delete'
  | 'conflict'
  | 'blocked'

/**
 * 每一組的動作引用，跟 DietLog 的食物引用是同一套兩案設計（見 diet-log/offline/types.ts 的說明）：
 * 案例 A 用 `exerciseServerId`（離線挑選既有公開/私人動作，伺服器建立當下自動 Fork）；
 * 案例 B 用 `exerciseClientUuid`（離線手打自訂動作，指向 exercise_catalog_mirror 裡尚未推送的那筆，
 * push 時要先確保它有 serverId）。`exerciseName`/`exercisePart` 是建立當下複製的顯示用快照，
 * 純粹給離線畫面顯示用，不是後端欄位。
 */
export interface OfflineWorkoutSetInput {
  exerciseServerId: number | null
  exerciseClientUuid: string | null
  exerciseName: string | null
  exercisePart: string | null
  weight: number
  reps: number
  rpe: number | null
  restSeconds: number | null
}

/**
 * Session 連同其 sets 視為單一不可切分的同步單位（跟後端這次 Phase 1 補上冪等建立時的決策一致：
 * update_session 更新時整包刪除重建 sets，set 的 server id 本來就不穩定）。離線建立/編輯都是
 * 整包覆蓋 sets 陣列，不對單一組數做逐筆 diff 或獨立同步狀態。
 */
export interface OfflineWorkoutSessionInput {
  title: string | null
  note: string | null
  startTime: string
  endTime: string | null
  sets: OfflineWorkoutSetInput[]
}

/** Dexie `workout_session_mirror` 表的 row 形狀——本地永久鏡像，同 body-metric 的鏡像設計 */
export interface WorkoutSessionMirrorRecord extends OfflineWorkoutSessionInput {
  clientUuid: string
  serverId: number | null
  syncStatus: WorkoutSyncStatus
  /** 本機版本：每次使用者意圖造成的本機寫入 +1，供推送／線上回應做 compare-and-set（見 offline/mirror/mirrorRevision.ts）；舊資料無此欄位視為 0 */
  localRevision?: number
}
