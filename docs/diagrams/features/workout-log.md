# workout-log 功能流程

來源檔案：

- `src/features/workout-log/routes.ts`
- `src/features/workout-log/api/index.ts`
- `src/features/workout-log/composables/useWorkoutLog.ts`（函式清單、`createLog`、`handleSessionSubmit` 及其前後段落）
- `src/features/workout-log/composables/useWorkoutSession.ts`
- `src/features/workout-log/composables/useRestTimer.ts`
- `src/features/workout-log/offline/types.ts`、`pushQueue.ts`
- `src/features/workout-log/offline/dashboardCompute.ts`（僅開頭註解）
- `src/features/exercise-library/offline/catalogStack.ts`（引用）
- `src/offline/mirror/catalogSyncDisabledError.ts`（僅被引用處）

## 概觀

訓練場次記錄：一個場次（Session）含多個動作、每個動作多組（Set）。路由 `/workout-log`，`requiresAuth` + `requiredModulesAll: [WORKOUT_LOG, EXERCISE_LIB]`（兩個都要）。
API（`/v1/workout-logs/`）：`POST`、`GET`（列表）、`GET /sync`、`PATCH /:id`、`DELETE /:id`。
`routes.ts` 以 side-effect import 註冊同步進入點。個人紀錄型鏡像的一般機制見[第 6 層](../06-local-mirror.md)，飲食紀錄的對照版本見 [diet-log](./diet-log.md)。

## 1. 畫面組成

```mermaid
flowchart TB
    view["WorkoutLogView"] --> log["useWorkoutLog<br/>日／週／月檢視、讀取分流、建立／更新／刪除、場次管理器開關"]
    view --> mgr["WorkoutSessionManager"]
    mgr --> sess["useWorkoutSession<br/>場次編輯狀態：標題、動作、組數、計時"]
    mgr --> timer["useRestTimer<br/>組間休息倒數"]
    mgr --> sel["useExerciseSelector／ExerciseSelectorDrawer<br/>挑動作（exercise-library 目錄）"]
    mgr --> hist["useWorkoutHistorySelector<br/>匯入歷史課表"]
    log --> sync["useWorkoutLogSync<br/>(useMirrorSyncPwaGated)"]
    log --> ex["useExerciseCatalogSync<br/>（exercise-library）"]
```

## 2. 場次的三種模式

`useWorkoutSession.mode`：

| 模式     | 說明                                           | 時間來源                                                                                                      |
| -------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `live`   | 即時訓練：按開始後每秒用牆上時鐘校正已進行秒數 | 開始＝`liveStartTime`；結束＝送出當下                                                                         |
| `manual` | 補登：手動指定日期與起訖時間                   | `manualDate`＋`manualStartTime`／`manualEndTime`；結束時間早於開始時自動算成隔天（`resolveManualEndDateYmd`） |
| `edit`   | 編輯既有場次：`loadFromLog` 載入               | 沿用原場次                                                                                                    |

```mermaid
sequenceDiagram
    participant U as 使用者
    participant S as useWorkoutSession
    participant C as 動作目錄快取（Dexie）

    U->>S: addExercise(ex)
    S->>S: 單次最多 WORKOUT_SETS_MAX_PER_SESSION 組，超過 warning
    S->>S: 新增一個動作與預設一組（0 kg × 1 次、RPE 8）
    U->>S: addSet(exerciseIndex)
    S->>S: 沿用上一組的重量／次數／RPE，休息秒數歸零
    U->>S: importFromHistory(log)
    S->>S: 匯入後超過組數上限 → warning 並中止
    S->>C: 只對 API 沒給 exercise_image_url 的動作查本機目錄補圖
    S->>S: 休息秒數歸零，標題與備註只在目前為空／預設時才覆蓋
    U->>S: preparePayload()
    S->>S: 至少一組、每組次數 > 0、不超過組數上限；RPE 經 normalizeRpe
```

- `loadFromLog` 用遞增 `loadFromLogRequestId` 做 latest-wins：快速切換編輯不同紀錄時舊結果不能覆蓋新結果；`resetSession` 也會讓進行中的載入失效，避免晚到的歷史資料填進新場次（M-006）。
- 動作圖片優先順序：API 的 `exercise_image_url`（可為 `null`，代表動作沒圖）→ 本機目錄快取 → 退回部位圖示。本機查詢失敗只記錄，不讓整個載入失敗。
- 即時計時器用 `setInterval`，並以牆上時鐘校正，避免頁面背景化後計數漂移。

## 3. 組間休息計時

```mermaid
stateDiagram-v2
    [*] --> 閒置
    閒置 --> 倒數中: startRest(seconds)（預設 90 秒）
    倒數中 --> 倒數中: addTime(±秒)
    倒數中 --> 閒置: 倒數到 0 → notifyRestComplete(模式)
    倒數中 --> 閒置: stopRest()
    倒數中 --> 倒數中: 再次 startRest（先 stopRest 再重啟）
    閒置 --> 閒置: startRest(≤0 或非數字) → 歸零
```

- 提示方式由 `getAlertMode()` 決定（預設 `both`），實作在 `utils/restAlertNotify`、`restAlertSound`、`restAlertPattern`，未讀。
- 元件卸載（`onBeforeUnmount`）會停止計時。

## 4. 送出：建立、更新、刪除

```mermaid
flowchart TB
    sub["handleSessionSubmit(data)"] --> busy{"isSubmitting？"}
    busy -- 是 --> stop["忽略"]
    busy -- 否 --> gen["記下 submittedGeneration"]
    gen --> ed{"editingLog？"}
    ed -- 是 --> up["updateLog(id, data)"]
    ed -- 否 --> cu["pendingCreateClientUuid ??= randomUUID()<br/>createLog({...data, client_uuid})"]
    cu --> clr["成功才清掉 pendingCreateClientUuid"]
    up --> chk{"成功？"}
    clr --> chk
    chk -- 否 --> keep["保留表單（失敗重試沿用同一個 client_uuid）"]
    chk -- 是 --> g{"世代仍相同？"}
    g -- 否 --> nokill["不關閉管理器<br/>（使用者已開了新場次，M-006）"]
    g -- 是 --> close["關閉管理器、清 editingLog"]
```

- 管理器是共用、持續掛載的：每次開啟／關閉都算一個新「場次世代」（`watch(..., { flush: 'sync' })` 同步計數，確保送出當下擷取的世代已包含剛剛的開啟動作）。
- 「新增」表單每次開啟對應一個**穩定的 `client_uuid`**：送出失敗後按重試仍是同一筆，成功或重新開啟才換新（L-083、L-091）。

`createLog` 的分流與 diet-log 的 `createBatchLog` 同構：

```mermaid
flowchart TB
    c["createLog"] --> o{"shouldUseOnlinePath？"}
    o -- 否 --> ld["createLocalDraft → success「訓練紀錄已儲存（本機儲存，未同步）」"]
    o -- 是 --> res["逐組 resolveOnlineExerciseId（負數合成 id → 反查目錄 → 必要時先推送動作）"]
    res --> nf{"解析不到動作？"}
    nf -- 是 --> e1["error「找不到該動作，請重新挑選」"]
    nf -- 否 --> api["POST /v1/workout-logs/"]
    api -- 成功 --> ok["success；本機優先模式 upsertFromServer；重抓列表"]
    api -- "CatalogSyncDisabledError" --> csd["createLocalDraft<br/>warning：動作庫同步已關閉，未上傳該自訂動作"]
    api -- "PWA ∧ 連不上伺服器" --> dg["markServerUnavailable → createLocalDraft<br/>warning「已先存在本機」"]
    api -- 其他 --> er["顯示錯誤"]
```

- **`CatalogSyncDisabledError` 分支**：訓練用到尚未同步的自訂動作，而動作庫同步又是關的；為避免替使用者建立全站可見的公開動作（M-030），改存本機草稿並說明，不是錯誤。
- 更新同構（`updateLog`）：`id < 0`（從未同步）或不走線上時只改本機草稿；線上失敗且連不上伺服器時降級成 `pending_update`。刪除同理，降級成 `pending_delete`，提示「已排入待同步刪除」。

## 5. 推送

與 [body-metric](./body-metric.md) 的推送結果對照（[第 6 層](../06-local-mirror.md) §2）大致相同，workout-log 特有：

| 項目              | workout-log                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 同步單位          | **Session 連同其 sets 是單一不可切分單位**：更新時整包刪除重建 sets（set 的 server id 本來就不穩定），離線建立／編輯都是整包覆蓋 sets 陣列，不對單一組數做逐筆 diff |
| 解析動作          | `resolveSets`：案例 A 用 `exerciseServerId`；案例 B 用 `exerciseClientUuid` 並先 `resolveExerciseServerId`。**任何一組解析失敗就整包放棄這次推送**，留待下輪        |
| 400／**409**／422 | 非刪除 → `blocked`；刪除 → 維持 `pending_delete`。註解：409 是「`client_uuid` 撞到其他使用者的場次」，視為草稿資料錯誤而非衝突                                      |
| 動作庫同步被關    | `CatalogSyncDisabledError` → `skip`，草稿維持待同步，並記下動作名稱                                                                                                 |
| 手動同步提示      | `pushAllPending` 回傳 `notice`：「有訓練用到尚未同步的動作「X」，因動作庫同步已關閉而未上傳；請開啟動作庫同步，或改用已同步的動作」                                 |

## 6. 讀取

- `useWorkoutLog` 提供週（預設）／月／自訂區間檢視；以台北時區的「今天」為錨點（`todayTpeYmd`），`navigateDate(±1)` 前後移動，`calculateRange` 算出區間。
- 本機優先模式讀 `workout_session_mirror` 並在前端過濾關鍵字與區間；線上模式用 `fetchWorkoutLogs` 依區間抓列表，**超過上限會提示並標記 `isRangeIncomplete`**。自訂區間的列表另有前端分頁（每頁 20 筆）。
- `dashboardCompute.ts` 逐規則 port 後端 `get_workout_dashboard.py`，供本機模式算出與 API 同形狀的健身儀表板與篩選中繼資料；它放在 `workout-log` 而不是 `analytics`，理由與後端把這個 use case 放在 fitness 自己的 `use_cases/` 相同：只需要 workout-log 自己的資料。
- 切到本機模式時 `loading` 一律 `false`。

## 觀察

- `workout-log` 與 `exercise-library` 雙向依賴（15 條與 1 條），與 `diet-log` ↔ `food-library` 是同一個形狀，見第 3 層。
- `diet-log` 的推送遇 409 沒有處理分支，`workout-log` 則明確把 409 歸為 `blocked`；兩份 `pushQueue` 在錯誤分類上並不一致。
- 休息計時與即時訓練計時都用 `setInterval`，各自在 `onBeforeUnmount` 清除（`useRestTimer`、`useWorkoutSession` 第 316 行）；`useWorkoutSession` 另在重設場次時 `stopTimer()`。

## 待確認

- `WorkoutLogView.vue`、`WorkoutSessionManager.vue`、`WorkoutSessionExercise.vue`、日／週／月元件、`session/` 子目錄的畫面行為未讀。
- `useExerciseSelector`（動作挑選抽屜）與 `useWorkoutHistorySelector` 只讀了檔名與行數，流程依其用途推斷，未畫圖。
- `WORKOUT_SETS_MAX_PER_SESSION` 與其他常數值（`constants/index.ts`）未讀。
- `useWorkoutLog.ts` 的 `updateLog`／`deleteLog` 只讀了行號與 grep 出的訊息，降級細節依註解描述。
- `restAlertNotify` 等工具（聲音、震動、系統通知）與 `useRestAlertPreference` 的儲存位置（localStorage 與否）未讀。
