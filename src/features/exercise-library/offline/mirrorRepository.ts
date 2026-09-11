/**
 * `exercise_catalog_mirror` 表的 CRUD 包裝——本地動作目錄快取（公開 wiki + 自己的私人/Fork），
 * 同時身兼離線手打自訂動作（案例 B）的 push queue。既有公開/私人動作在這張表裡永遠是
 * `syncStatus: 'synced'`，只讀不寫；只有本機新建立的自訂動作會是 `pending_create`。
 *
 * 實作已收斂進 catalogStack.ts（見該檔案開頭說明），這裡只維持原本的匯出名稱，呼叫端
 * （useExerciseLibraryPage.ts／useWorkoutLog.ts／registerSync.ts…）不用改匯入路徑。
 */
import { exerciseCatalogStack } from './catalogStack'

export const createOfflineExercise = exerciseCatalogStack.createOfflineRecord
export const listCatalog = exerciseCatalogStack.listCatalog
/** 離線挑選公開/私人動作（案例 A）用的關鍵字搜尋，直接在本地目錄快取裡找，不打 API */
export const searchCatalog = exerciseCatalogStack.searchCatalog
export const getByClientUuid = exerciseCatalogStack.getByClientUuid
/** 非 synced 狀態的列（目前只有 pending_create/conflict/blocked），供 push queue 使用 */
export const listPending = exerciseCatalogStack.listPending
export const setStatus = exerciseCatalogStack.setStatus
/** Push 成功後：原地把這筆標成 synced，帶入伺服器權威 id，不刪除——目錄快取要永久留著。 */
export const markSynced = exerciseCatalogStack.markSynced
/** Pull sync 用：把伺服器抓回來的一筆寫進目錄快取（新增或覆蓋），一律標成 synced */
export const upsertFromServer = exerciseCatalogStack.upsertFromServer
export const removeByClientUuid = exerciseCatalogStack.removeRecord
/** Partial 更新單一欄位子集，不動未帶到的欄位；同時服務「本機草稿的真正編輯」與「線上編輯
 *  成功後回頭 patch 本機快取那一列」兩種呼叫端 */
export const updateLocalFields = exerciseCatalogStack.updateLocalFields
/** 上傳代表圖片成功後，把回傳的 URL patch 回本機鏡像那一列，避免要等下次 pull sync 才反映 */
export const updateImageUrl = exerciseCatalogStack.updateImageUrl
