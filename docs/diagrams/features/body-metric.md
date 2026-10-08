# body-metric 功能流程

來源檔案：

- `src/features/body-metric/routes.ts`
- `src/features/body-metric/api/index.ts`
- `src/features/body-metric/composables/useBodyMetricPage.ts`
- `src/features/body-metric/composables/useBodyMetric.ts`（僅函式清單與 grep）
- `src/features/body-metric/composables/useBodyMetricSync.ts`
- `src/features/body-metric/offline/types.ts`、`registerSync.ts`、`pullSync.ts`、`pushQueue.ts`、`mirrorRepository.ts`、`bmrCalculator.ts`
- `src/offline/mirror/useMirrorSyncPwaGated.ts`、`createMirrorTableHelpers.ts`、`onlineMutation.ts`
- `src/offline/sync/pullSyncCursor.ts`
- `README.md`

## 概觀

體態紀錄：體重、身高、體脂、活動量，後端算 BMR、TDEE、目標熱量。路由 `/body-metric`，`requiresAuth` + `requiredModule: BODY_METRIC`。
API（`/v1/body-metrics/`）：`POST`、`GET`（列表）、`GET /sync`（Pull sync 游標分頁，含已刪除）、`GET /latest`（`as_of_date`）、`PATCH /:id`、`DELETE /:id`。
**這是 Local Mirror 的參考實作**（`README.md` 稱 `features/body-metric/offline/` 為參考）。本文件只講 body-metric 特有的部分；一般機制（列狀態、推送結果、版本憑證、拉取游標）見[第 6 層](../06-local-mirror.md)。
`routes.ts` 以 side-effect `import './offline/registerSync'` 在 App 啟動時註冊同步進入點，與路由本身無關（`routes.ts` 註解）。

## 1. 讀取：兩條路徑

`useBodyMetricPage` 依 `shouldReadLocalMirror`（來自 `useModuleSyncMode(BODY_METRIC)`）分流。**這個開關只影響「讀」，不影響「寫」**。

```mermaid
flowchart TB
    page["BodyMetricView"] --> mode{"shouldReadLocalMirror？"}
    mode -- "是（PWA／無權限／API 連不上…）" --> live["useLocalMirrorLiveQuery<br/>offlineDb.bodyMetricMirror.toArray()"]
    live --> entries1["recordToEntry<br/>（serverId 為 null → id = 0 哨兵）"]
    mode -- "否（一般瀏覽器分頁）" --> api["useBodyMetric：<br/>GET 列表（依圖表區間）+ GET /latest"]
    api --> entries2["itemToEntry（syncStatus = synced）"]
    entries1 --> view["sortedChartItems／latestItem"]
    entries2 --> view
```

| 項目             | 本機鏡像模式                                                         | 線上模式                                                                                  |
| ---------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 圖表資料         | liveQuery 即時，Pull／Push 結果自動反映，不需手動 refetch            | `setDateRange` + `fetchBodyMetrics`（區間上限內分頁抓齊，超過上限提示「請縮小日期範圍」） |
| 摘要（最新一筆） | 前端 LOCF：`selectedDate`（含）以前最新的一筆，排除 `pending_delete` | `GET /latest?as_of_date=…`（伺服器算同一套 LOCF 語意）                                    |
| loading 旗標     | 一律 `false`（同步狀態只由「待同步列」呈現）                         | 取自 `useBodyMetric`                                                                      |
| 切回線上         | `onDisabled`：補抓目前圖表區間與摘要，避免畫面停在從未抓過的線上資料 | –                                                                                         |

- 尚未同步的草稿沒有 `goalType`／`calorieOffset`，摘要卡用中性預設 `maintain`、`0` 頂替顯示。
- `useBodyMetric` 與 `useBodyMetricSync` 同時被 `useBodyMetricPage` 組合；`useBodyMetric({ fetchListOnMount: false })` 避免掛載就抓列表。

## 2. 寫入：線上優先，失敗才降級

`handleSubmit` 先判斷這筆是不是「從沒推送成功過」（`item.id === 0`），再判斷 `shouldUseOnlinePath`。

```mermaid
flowchart TB
    start["handleSubmit"] --> nv{"正在編輯的這筆<br/>serverId 為 null？"}
    nv -- 是 --> off
    nv -- 否 --> on{"shouldUseOnlinePath？"}
    on -- 否 --> off["離線路徑"]
    on -- 是 --> mut{"編輯 且 讀本機鏡像？"}
    mut -- 是 --> tok["beginOnlineMutation 領版本憑證"]
    mut -- 否 --> invoke
    tok --> invoke["updateMetric／createMetric（線上 API）"]
    invoke --> ok{"成功？"}
    ok -- 是 --> wb["本機鏡像模式：applyOnlineResponse（憑證仍有效才寫回）<br/>線上模式：重抓列表"]
    wb --> close["關閉對話框"]
    ok -- 否 --> nd{"PWA 且 networkDown？"}
    nd -- 否 --> keep["API 錯誤已由全域提示；保留表單"]
    nd -- 是 --> fb["降級存本機草稿<br/>（沿用線上表單的可選欄位，不強制身高／活動量）"]
    fb --> warn["warning「目前連不上伺服器，已先存在本機」"]
    off --> req{"身高與活動量都有？"}
    req -- 否 --> w["warning「目前不會即時同步，身高與活動量為必填」"]
    req -- 是 --> draft["createDraft／updateDraft"]
```

- **非 PWA standalone 不註冊 `onNetworkDown`**：API 失敗就顯示錯誤，不 fallback 寫本機（一般分頁沒有正當理由持有本機資料）。
- 離線路徑強制身高與活動量必填，因為離線時前端要自己算 BMR／TDEE（缺任一個就整組算不出來）。`BodyMetricFormDialog` 在表單層把關，`handleSubmit` 是最後一道防線。
- 降級存本機時，若編輯的是「只存在於伺服器、尚未 pull 到本機」的紀錄（`updateOffline` 回傳 `false`），沒有寫入任何東西，保留表單並提示「這筆紀錄尚未同步到本機，無法先存本機」（L-074），不顯示「已排隊」。

## 3. 刪除

```mermaid
flowchart TB
    del["handleDelete(entry)"] --> c{"從未同步（id = 0）<br/>或 shouldUseOnlinePath 為 false？"}
    c -- 是 --> d1["confirmAndDelete → deleteOffline"]
    d1 --> m1["從未同步：直接移除，「已刪除」<br/>已同步過：標 pending_delete，「已排入待同步刪除」"]
    c -- 否 --> d2["deleteMetric（線上）"]
    d2 --> r{"結果"}
    r -- 成功 --> s["本機鏡像模式：removeRecord<br/>線上模式：重抓列表"]
    r -- "PWA 且 networkDown" --> q{"deleteOffline 有寫入？"}
    q -- 是 --> w["warning「已排入待同步刪除」"]
    q -- 否 --> e["error「尚未同步到本機，無法排入待同步刪除」"]
    r -- 其他失敗 --> x["全域提示"]
```

## 4. BMR／TDEE 離線計算

後端權威；離線草稿在本機算一份供畫面即時預覽，推送成功後以伺服器回應覆寫。

```mermaid
flowchart LR
    in["體重、身高、性別、生日、<br/>紀錄日期、活動量、熱量偏移"] --> chk{"身高／性別／生日／<br/>活動量／偏移 任一為 null？"}
    chk -- 是 --> n["bmr／tdee／targetCalories 全為 null"]
    chk -- 否 --> age["年齡 = 以生日為界的整歲"]
    age --> bmr["BMR = 10×體重 + 6.25×身高 − 5×年齡 + 5（男）<br/>或 − 161（其他）<br/>體重、身高先取到小數 2 位"]
    bmr --> tdee["TDEE = BMR × 活動係數<br/>1.2／1.375／1.55／1.725／1.9"]
    tdee --> tgt["目標熱量 = round(max(TDEE + 偏移, BMR))"]
```

- 性別、生日、熱量偏移來自 `profile_snapshot`（Dexie），掛載時讀一次；詳見 [user 功能流程](./user.md) §1。
- `calculateOfflineBmr` 的註解寫明年齡演算法是「移植假設，未逐行對照後端 Python 原始碼」。

## 5. 同步與重試

- 註冊：`registerModuleSync(BODY_METRIC, { subs: [{ metaKey: 'bodyMetric', … }], pushPending, requiresPwaStandalone: true })`，只有 PWA standalone 會被背景同步（見[第 5 層](../05-cross-cutting.md) §5）。
- 單一子資源（沒有 `subResourceKey`），用模組層級的 `latest_updated_at` 判斷游標是否落後。
- Pull 的 `applyItem`：`applyServerItem(client_uuid, deleted_at, () => toMirrorRecord(item))`，本機有未送出的草稿就跳過覆寫。
- `toMirrorRecord` 也被線上直送成功後直接映射使用，不必再打一次 `/sync`。
- 「待同步 N 筆」badge 來自 `pendingCount`；`blocked` 的列由 `retryBlocked(clientUuid)` 重試：有 `blockedFrom` 就重送刪除，沒有 `serverId` 回 `pending_create`，否則 `pending_update`。

## 觀察

- 一筆資料同時有三種身分：`clientUuid`（鏡像主鍵、全程不變）、`serverId`（可為 `null`）、畫面哨兵 `id = 0`。畫面層用 `id === 0` 判斷「從未同步」，容易在新增程式碼時誤把 `0` 當成真正的伺服器 id。
- `useBodyMetricPage` 約 380 行，是讀路徑分流、寫路徑分流、降級策略的交會點，閱讀成本高。
- `onboarding` 的體態步驟直接呼叫 `bodyMetricAPI.create`（線上），不走這裡的離線寫入路徑（見 [onboarding 功能流程](./onboarding.md) §3）。

## 待確認

- `BodyMetricFormDialog`、`BodyMetricHistoryBoard`、`BodyMetricTrendChart` 等元件的畫面細節未讀。
- `useBodyMetric.ts` 只讀了函式清單與 grep 出的行，區間上限常數 `HISTORY_RANGE_MAX_ITEMS` 的值未讀。
- `types/index.ts` 的 `BodyMetricItem` 欄位只依 composable 用到的部分描述。
- `useLocalMirrorLiveQuery` 內部（Dexie `liveQuery` 的訂閱與取消）未讀。
