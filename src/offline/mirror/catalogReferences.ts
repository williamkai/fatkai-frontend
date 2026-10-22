/**
 * 目錄（動作庫／食物庫）判斷「本機鏡像是否仍引用某筆項目」用的查詢。
 * 這些查詢讀的是 workout-log／diet-log 的鏡像表，但被 exercise-library／food-library 使用；
 * 放在 offline/ 共用層，避免 features 之間互相 import 形成循環依賴（見 scripts/checkFeatureCycles.mjs）。
 */
import { offlineDb } from '@/offline/storage/db'

/**
 * 供 exercise-library 判斷「這筆本機未推送的自訂動作能不能直接刪除」用：動作一旦推送成功，
 * markSyncedIfUnchanged() 會把整包 sets 換成伺服器回應（exerciseClientUuid 一律變 null，改存
 * exerciseServerId），所以還留著非 null exerciseClientUuid 的場次，一定是還沒推送、
 * 真的在用這個動作。sets 是巢狀陣列沒建索引，全表掃描即可，不用為此加 Dexie schema migration。
 */
export async function isExerciseReferencedLocally(exerciseClientUuid: string): Promise<boolean> {
  const match = await offlineDb.workoutSessionMirror
    .filter((record) => record.sets.some((set) => set.exerciseClientUuid === exerciseClientUuid))
    .first()
  return match !== undefined
}

/** 本機訓練紀錄已引用過的動作伺服器 id（略過待刪除的場次），供動作庫「尚未使用過的公開」範圍判斷 */
export async function listUsedExerciseServerIds(): Promise<Set<number>> {
  const sessions = await offlineDb.workoutSessionMirror
    .filter((record) => record.syncStatus !== 'pending_delete')
    .toArray()
  const ids = new Set<number>()
  for (const session of sessions) {
    for (const set of session.sets) {
      if (set.exerciseServerId !== null) ids.add(set.exerciseServerId)
    }
  }
  return ids
}

/**
 * 供 food-library 判斷「這筆本機未推送的自訂食物能不能直接刪除」用：食物一旦推送成功，
 * markSynced() 會把參照它的飲食紀錄的 foodClientUuid 清成 null（改存 foodServerId），
 * 所以還留著非 null foodClientUuid 的紀錄，一定是還沒推送、真的在用這筆食物。
 * foodClientUuid 沒有建索引（用量小，全表掃描即可，不用為此加 Dexie schema migration）。
 */
export async function isFoodReferencedLocally(foodClientUuid: string): Promise<boolean> {
  const match = await offlineDb.dietLogMirror
    .filter((record) => record.foodClientUuid === foodClientUuid)
    .first()
  return match !== undefined
}

/** 本機飲食紀錄已引用過的食物伺服器 id（略過待刪除的紀錄），供食物庫「尚未使用過的公開」範圍判斷 */
export async function listUsedFoodServerIds(): Promise<Set<number>> {
  const records = await offlineDb.dietLogMirror
    .filter((record) => record.syncStatus !== 'pending_delete' && record.foodServerId !== null)
    .toArray()
  return new Set(records.map((record) => record.foodServerId as number))
}
