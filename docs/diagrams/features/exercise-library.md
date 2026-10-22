# exercise-library 功能流程

來源檔案：

- `src/features/exercise-library/routes.ts`
- `src/features/exercise-library/api/index.ts`
- `src/features/exercise-library/composables/useExerciseLibraryPage.ts`（`localComparator`、`messages`、`isReferencedLocally` 設定處）
- `src/features/exercise-library/composables/useExerciseList.ts`（預設查詢參數）
- `src/features/exercise-library/offline/catalogStack.ts`
- `src/features/exercise-library/types/index.ts`（僅搜尋參數與欄位）
- 其餘與 [food-library](./food-library.md) 共用的檔案（`useCatalogLibraryPage.ts`、`createCatalogOfflineStack.ts` 等）

## 概觀

動作資料庫：公開動作 Wiki、根項目建立、個人 Fork。路由 `/exercise-library`，`requiresAuth` + `requiredModule: EXERCISE_LIB`。
API（`/v1/exercises/`）與食物庫結構相同：`POST`、`GET`、`GET /sync`、`GET /:id`、`PATCH /:id`、`DELETE /:id`、`PATCH /:id/image`。
**頁面流程（新增、編輯、刪除、上傳、讀取分流）與 food-library 完全共用 `useCatalogLibraryPage`**，請看 [food-library 功能流程](./food-library.md) 的第 1～6 節與[第 6 層](../06-local-mirror.md) §7。這份只記錄差異。

## 與 food-library 的差異

| 項目                                  | food-library                                                                     | exercise-library                                                  |
| ------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 欄位                                  | 名稱、品牌、說明、份量、熱量與營養素                                             | 名稱、部位（`part`）、類型（`exercise_type`）、說明               |
| 本機搜尋比對                          | 名稱、品牌                                                                       | 名稱、部位、類型                                                  |
| 本機可排序欄位                        | `calories`、`protein`、`fat`、`carbohydrates`（數值比較）；其餘退回 `updated_at` | `name`、`part`（字串比較，缺值視為空字串）；其餘退回 `updated_at` |
| 後端可用 `sort_by`                    | –                                                                                | `updated_at`、`created_at`、`name`、`part`、`exercise_type`       |
| 預設查詢                              | 每頁 12、`scope: smart`、`updated_at desc`                                       | 每頁 12、`scope: smart`、`updated_at` 排序                        |
| 同步模組鍵                            | `foodCatalog`（`FOOD_LIB`）                                                      | `exerciseCatalog`（`EXERCISE_LIB`）                               |
| 本機引用檢查                          | `diet-log` 的 `isFoodReferencedLocally`                                          | `workout-log` 的 `isExerciseReferencedLocally`                    |
| 同步失敗文案                          | 食物庫同步失敗                                                                   | 動作庫同步失敗                                                    |

## 目錄沒有同步開關

食物庫、動作庫是 Wiki 公開協作資料（後端 ADR-0003），`syncSettings` store 對這兩個模組的 `isSyncEnabled` 一律回傳 `true`（即使 persist 舊值為 `false`），`setSyncEnabled` 也不會寫入關閉值，設定頁（`SyncSettingsForm.vue`）不再提供它們的開關與「立即同步」按鈕（CAT-SW）。因此訓練紀錄引用尚未同步的離線手打動作時，`resolveServerId` 一律直接推送動作草稿（POST `/v1/exercises/`，帶 `client_uuid`，後端冪等），不再有「同步關閉而拒絕推送」的分支（原 M-030 已移除）。

## 觀察

- 後端的 `keyword` 對 `name`／`part`／`exercise_type` 做 OR `ilike`，**沒有獨立的 `part` 過濾參數**（`types/index.ts` 註解）。UI 的「部位快篩」與自由文字搜尋因此共用同一個 `keyword` 欄位。
- `exercise-library` 與 `workout-log` 互相依賴：`workout-log → exercise-library`（15 條）、`exercise-library → workout-log`（1 條，引用檢查），見第 3 層。

## 待確認

- `ExerciseLibraryView.vue` 與元件（部位快篩、表單）的畫面行為未讀。
- 動作的 `part`、`exercise_type` 可選值是否為固定清單（`constants/`）未讀。
