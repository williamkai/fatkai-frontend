# diet-log 功能流程

來源檔案：

- `src/features/diet-log/routes.ts`
- `src/features/diet-log/api/index.ts`
- `src/features/diet-log/composables/useDietLog.ts`（`createBatchLog`、dashboard 與鏡像讀取分流段落）
- `src/features/diet-log/composables/useDietLogManagerFlow.ts`
- `src/features/diet-log/composables/useDietBasket.ts`
- `src/features/diet-log/offline/types.ts`、`pushQueue.ts`
- `src/features/diet-log/offline/dashboardCompute.ts`、`analyticsCompute.ts`、`nutritionCalculator.ts`（僅開頭註解與介面）
- `src/features/food-library/composables/useFoodCatalogSync.ts`（引用）
- `README.md`

## 概觀

每日飲食紀錄：依餐別（早餐、午餐…）記錄吃了什麼，顯示當日營養儀表板。
路由 `/diet-log`，`requiresAuth` + `requiredModulesAll: [DIET_LOG, BODY_METRIC, FOOD_LIB]`（三個都要）。
API（`/v1/diet-logs/`）：`POST`、`POST /batch`、`GET`（列表）、`GET /summary`、`GET /dashboard`（`target_date`）、`GET /sync`、`PATCH /:id`、`DELETE /:id`。
`routes.ts` 以 side-effect `import './offline/registerSync'` 註冊同步進入點。個人紀錄型鏡像的一般機制見[第 6 層](../06-local-mirror.md)；本文件只講飲食特有的部分。

## 1. 畫面組成

```mermaid
flowchart TB
    view["DietLogView"] --> log["useDietLog<br/>讀：dashboard／本機鏡像　寫：批次新增、更新、刪除"]
    view --> mgr["useDietLogManagerFlow<br/>加食物的抽屜：搜尋食物、籃子、批次送出"]
    mgr --> basket["useDietBasket<br/>籃子"]
    mgr --> food["useFoodList／useFoodCatalogSync<br/>（food-library）"]
    mgr -- "createBatchLog" --> log
    log --> sync["useDietLogSync<br/>(useMirrorSyncPwaGated)"]
    log --> food
```

- `useDietLogManagerFlow` 以 `createBatchLog`、`recordDate`、`onSuccess` 三個選項與 `useDietLog` 銜接；它自己**複製了一份**食物目錄的本機優先分流（`localAllRecords`、`sortLocalFoodList`、`localSubmitForm`），註解標明是「比照 `useFoodLibraryPage.ts` 已驗證過的寫法」，沒有改用 `useCatalogLibraryPage`。

## 2. 加入食物到籃子並批次送出

```mermaid
sequenceDiagram
    participant U as 使用者
    participant M as useDietLogManagerFlow
    participant B as useDietBasket
    participant L as useDietLog.createBatchLog

    U->>M: openAddDialog(mealType)
    M->>M: 開抽屜：清籃子、keyword 清空、scope = smart、載入偏好、fetchFoods
    U->>M: 輸入關鍵字（debounce）／點關鍵字捷徑／換頁
    U->>M: handleAddToBasket(food)
    M->>B: addToBasket(food, 日期)
    alt 籃子已有該食物
        B-->>U: 份數 +1
    else 已達 DIET_LOG_BATCH_MAX_ITEMS
        B-->>U: warning「單次最多加入 N 種食物」
    else
        B->>B: 新增項目：record_at = 日期 + 現在時間（UTC ISO）<br/>每項目一個穩定 client_uuid
    end
    U->>M: handleBatchSave
    M->>M: 記下送出當下快照 submitted
    M->>L: createBatchLog({ items })
    L-->>M: true／false
    alt 成功
        M->>M: onSuccess、關抽屜
        M->>B: 籃子未改動 → 全清；等待期間被改動 → 只移除已送出的項目（M-005）
    end
```

- 每個籃子項目有**穩定的 `client_uuid`**：送出失敗重試、離線降級沿用同一個，後端才能逐筆冪等去重（L-087）。
- 食物搜尋用「關鍵字捷徑」：偏好設定中的 `diet_log.search_keywords`（沒自訂用預設，見 [user 功能流程](./user.md) §3）。
- 關閉抽屜 300 ms 後才清空清單，避免關閉動畫期間畫面閃爍；`onBeforeUnmount` 會清掉該計時器。

## 3. `createBatchLog`：線上、離線、降級

```mermaid
flowchart TB
    start["createBatchLog"] --> v{"筆數 1 ~ DIET_LOG_BATCH_MAX_ITEMS？"}
    v -- 否 --> w["warning，返回 false"]
    v -- 是 --> path{"shouldUseOnlinePath？"}
    path -- 否 --> loc["createLocalDrafts"]
    loc --> lok["success「成功記錄飲食！（本機儲存，未同步）」"]
    path -- 是 --> res["逐筆 resolveOnlineFoodItemId<br/>（負數合成 id → 反查目錄 → 必要時先推送食物）"]
    res --> nf{"解析不到食物？"}
    nf -- 是 --> e1["error「找不到該食物，請重新挑選」"]
    nf -- 否 --> api["POST /v1/diet-logs/batch"]
    api -- 成功 --> ok["success；本機優先模式再把回應逐筆 upsertFromServer 寫入鏡像"]
    ok --> mf{"鏡像寫入失敗？"}
    mf -- 是 --> mw["warning「紀錄已新增，但本機資料尚未更新」<br/>不回報失敗，避免使用者重送而重複建立（M-026）"]
    api -- 失敗 --> ur{"PWA ∧ 連不上伺服器？"}
    ur -- 是 --> dg["markServerUnavailable → createLocalDrafts<br/>warning「已先存在本機」"]
    ur -- 否 --> er["顯示錯誤，不 fallback"]
```

`createLocalDrafts` 的細節：

```mermaid
sequenceDiagram
    participant L as createLocalDrafts
    participant F as 食物目錄鏡像
    participant D as diet_log_mirror

    loop 每個籃子項目
        L->>F: resolveFoodByNumericId（找不到 → 中止，error）
    end
    loop 每筆
        L->>D: dietSync.createOffline<br/>（複製食物快照 + 本機算營養素）
    end
    Note over L,D: 中途失敗（例如 IndexedDB 配額不足）→<br/>逐一 deleteOffline 還原本次已存入的草稿（M-027）<br/>error「離線儲存失敗，請重試（本次已存入的紀錄已還原）」
```

- 逐筆寫入本機草稿**沒有跨筆交易**，所以靠補償還原避免使用者看到部分紀錄、重試又重複建立。
- 離線營養素由 `calculateOfflineDietNutrients` 試算：熱量四捨五入到 1 位、蛋白質等到 2 位（`roundHalfUp`）；與 body-metric 的離線 BMR 同一定位，只是離線預覽值，推送成功後以伺服器回傳值覆蓋。

## 4. 草稿裡的食物引用：兩個案例

```mermaid
flowchart TB
    subgraph A["案例 A：離線挑選既有公開／私人食物"]
        a1["foodServerId 有值<br/>foodClientUuid = null"] --> a2["推送時直接用該 id 建立 DietLog<br/>伺服器在建立當下自動處理 Fork"]
    end
    subgraph B["案例 B：離線手打全新食物"]
        b1["foodServerId = null<br/>foodClientUuid → food_catalog_mirror 尚未推送的食物"] --> b2["推送前先 resolveFoodServerId：<br/>必要時先推送食物取得 id"]
        b2 --> b3["再用該 id 建立 DietLog"]
    end
```

- **兩階段同步，不能顛倒順序**：飲食紀錄的伺服器端要求食物 id，所以案例 B 一定先推食物。
- 食物推送失敗（`skip`、`null`）時，這筆飲食紀錄也 `skip`，保持 `pending_create`，下輪再試。
- `resolveFoodServerId` 斷線時會拋「連不上伺服器」而不是回 `null`（見[第 6 層](../06-local-mirror.md) §7），推送端據此回 `network-down`。

## 5. 推送結果

與 body-metric 的 `pushQueue` 對照（[第 6 層](../06-local-mirror.md) §2）相同，差異：

| 項目         | diet-log                                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------- |
| 建立 payload | `food_item_id`（已解析）、`serving_count`、`meal_type`、`record_at`、`client_uuid`                         |
| 更新 payload | `serving_count`、`meal_type`、`record_at`（**不能改食物**）                                                |
| 伺服器權威值 | `serverId`、`foodServerId`、食物快照（名稱／品牌／單位）、四種營養素與鈉                                   |
| 409          | **沒有處理**：與 body-metric 不同，這份 `pushQueue` 沒有 `409 → conflict` 分支，會落到最後的 `throw error` |

> 409 一項是比對 `diet-log/offline/pushQueue.ts` 與 `body-metric/offline/pushQueue.ts` 得到的差異；後端是否會對飲食紀錄回 409 未查，見待確認。

## 6. 讀取：儀表板

```mermaid
flowchart TB
    m{"shouldReadLocalMirror（DIET_LOG）？"} -- 否 --> api["GET /v1/diet-logs/dashboard?target_date"]
    m -- 是 --> live["liveQuery diet_log_mirror"]
    live --> bm{"BODY_METRIC 也在讀本機鏡像？"}
    bm -- 是 --> snap["用本機體態鏡像取『日期 ≤ 選定日』最新一筆<br/>（同後端 get_latest_log(before_date)）"]
    bm -- 否 --> nosnap["不使用本機體態快照"]
    snap --> build["buildDailyDietDashboard（逐函式 port 自後端 get_daily_dashboard.py）"]
    nosnap --> build
    build --> out["DailyDietDashboard（與 API 同形狀）"]
```

- **雙模組閘門**：後端 dashboard 同時要求 `DIET_LOG`、`BODY_METRIC` 權限；本機體態快照只在兩個模組都讀本機鏡像時才使用，避免兩邊同步狀態分歧時讀到不保證即時的鏡像。
- 目標營養素比例取自 `profile_snapshot`；使用者沒有 profile 時沿用後端 fallback `20/30/50`（蛋白質／脂肪／碳水）。
- `analyticsCompute.ts` 同樣 port 自後端 `DietLogService.get_diet_log_analytics`，供 `analytics` 在本機模式下計算區間分析，見 [analytics 功能流程](./analytics.md) §2。
- 本機模式下 `loading` 一律 `false`；切回線上時補抓所選日期的 dashboard。

## 7. 更新與刪除

- 草稿 `id < 0`（`localIdFromClientUuid` 的合成值）代表從未同步：更新、刪除都只改本機。
- 已同步的紀錄：線上優先；PWA 連不上伺服器時降級成 `pending_update`／`pending_delete`；更新線上成功後，本機優先模式用 `beginOnlineMutation` 領版本憑證再寫回鏡像（[第 6 層](../06-local-mirror.md) §3）。
- 本機降級更新時，營養素以現有食物快照重算（`resolveFoodForRecord`）。

## 觀察

- `useDietLogManagerFlow` 與 `food-library` 的 `useCatalogLibraryPage` 有大量重複的本機分流程式碼；`useCatalogLibraryPage` 的檔頭註解說兩個 feature 的頁面實作已收斂（CAT-OPT-03），但飲食紀錄的抽屜沒有跟進。
- `diet-log` 同時依賴 `food-library`（14 條 import）、`body-metric`（1 條）與 `analytics`（1 條 type-only），是依賴最重的 feature 之一，見第 3 層。
- 批次上限 `DIET_LOG_BATCH_MAX_ITEMS` 同時限制籃子與送出，兩處各自檢查。

## 待確認

- `DietLogView.vue`、`DietLogManager.vue`、`DietLogMealGroup.vue`、`DietLogChart.vue`、`DietLogSummary.vue` 的畫面行為未讀。
- `DIET_LOG_BATCH_MAX_ITEMS` 的值（`constants/index.ts`）未讀。
- 後端是否會對 `POST /v1/diet-logs/` 回 409，以及飲食紀錄推送遇 409 的實際行為未查；`pushQueue.ts` 沒有處理，推測落入 `throw`，由 `useMirrorSyncPwaGated` 的 catch 顯示錯誤。
- `useDietLog.ts` 的 `updateLog`／`deleteLog` 只讀了函式簽名與 grep 出的行，降級細節依行號與註解描述。
- `analyticsCompute.ts`、`dashboardCompute.ts` 只讀開頭，計算細節與後端的對齊程度未逐一核對。
