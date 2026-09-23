/**
 * 純函式版的 push queue 邏輯，供 `useExerciseCatalogSync` 使用，也直接供 WorkoutLog 離線建立
 * 案例 B（手打自訂動作尚未推送）呼叫 `resolveExerciseServerId` 解析 server id，不需要另外
 * 掛載一個 composable 實例。實作已收斂進 catalogStack.ts（見該檔案開頭說明）。
 */
import type { CatalogPushOutcome } from '@/offline/mirror/createCatalogOfflineStack'
import { exerciseCatalogStack } from './catalogStack'

export type ExercisePushOutcome = CatalogPushOutcome

export const pushExerciseDraft = exerciseCatalogStack.pushDraft

/**
 * 確保某筆本地動作已經有 serverId：已經有（synced，或案例 A 直接引用的公開/私人動作）就直接
 * 回傳；還沒有（案例 B、尚未推送的自訂動作）就立刻同步推送一次，成功才回傳新 id。
 * 供 WorkoutLog 離線建立時解析每一組的 `exercise_id`。
 */
export const resolveExerciseServerId = exerciseCatalogStack.resolveServerId

/** exercise_id > 0：真正的伺服器 id；< 0：本機合成 id，反查目錄快取取得整筆動作 */
export const resolveExerciseByNumericId = exerciseCatalogStack.resolveByNumericId

/** 線上直送前確保 exercise_id 是真正的伺服器 id，供 WorkoutLog 使用 */
export const resolveOnlineExerciseId = exerciseCatalogStack.resolveOnlineNumericId

/** 依序推送所有待送出的自訂動作；遇到斷線就整批中止，其餘留給下次 syncNow 重試 */
export const pushAllPendingExercises = exerciseCatalogStack.pushAllPending
