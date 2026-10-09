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
| `blockDependencyPushWhenSyncDisabled` | 預設（關）                                                                       | **開**（M-030）                                                   |
| 本機引用檢查                          | `diet-log` 的 `isFoodReferencedLocally`                                          | `workout-log` 的 `isExerciseReferencedLocally`                    |
| 同步失敗文案                          | 食物庫同步失敗                                                                   | 動作庫同步失敗                                                    |

## 為什麼動作庫要擋依賴推送

訓練紀錄引用一個尚未同步的離線手打動作時，會呼叫 `resolveServerId` 先把動作草稿推上去。建立動作會在後端產生**全站可見的公開項目**。若使用者已把「動作庫」同步開關關掉，這個副作用就違反了使用者的選擇。

```mermaid
sequenceDiagram
    participant W as workout-log（記錄訓練）
    participant S as exerciseCatalogStack
    participant ST as syncSettings store
    participant API as 後端

    W->>S: resolveServerId(clientUuid)
    S->>S: 這筆草稿 serverId 為 null？
    S->>ST: isSyncEnabled(EXERCISE_LIB)
    alt 同步開關關閉
        S-->>W: 拋 CatalogSyncDisabledError(模組, 動作名稱)
        Note over W: 呼叫端提示使用者並中止，<br/>不偷偷呼叫建立 API
    else 開啟
        S->>API: POST /v1/exercises/（帶 client_uuid，後端冪等）
        API-->>S: serverId
        S-->>W: serverId
    end
```

- 沒有作用中的 Pinia（純函式環境、單元測試）時視為允許，維持原行為。
- 食物庫沒有開這個旗標：預設 `false`，維持原行為。

## 觀察

- 後端的 `keyword` 對 `name`／`part`／`exercise_type` 做 OR `ilike`，**沒有獨立的 `part` 過濾參數**（`types/index.ts` 註解）。UI 的「部位快篩」與自由文字搜尋因此共用同一個 `keyword` 欄位。
- `exercise-library` 與 `workout-log` 互相依賴：`workout-log → exercise-library`（15 條）、`exercise-library → workout-log`（1 條，引用檢查），見第 3 層。

## 待確認

- `ExerciseLibraryView.vue` 與元件（部位快篩、表單）的畫面行為未讀。
- `CatalogSyncDisabledError` 的呼叫端（訓練紀錄）如何呈現給使用者，屬 `workout-log`，見 [workout-log 功能流程](./workout-log.md) §4。
- 動作的 `part`、`exercise_type` 可選值是否為固定清單（`constants/`）未讀。
