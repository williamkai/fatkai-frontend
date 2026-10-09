# image-transform 功能流程

來源檔案：

- `src/features/image-transform/routes.ts`
- `src/features/image-transform/api/index.ts`
- `src/features/image-transform/constants.ts`
- `src/features/image-transform/composables/useImageTransformCreate.ts`
- `src/features/image-transform/composables/useImageTransformDetail.ts`
- `src/features/image-transform/composables/useImageTransformList.ts`
- `src/features/image-transform/composables/useImageTransformPoller.ts`
- `src/features/image-transform/utils/jobPreset.ts`
- `src/features/image-transform/views/ImageTransformHomeView.vue`、`ImageTransformDetailView.vue`（僅 router 與 preset 相關行）
- `src/features/image-transform/components/ImageTransformPicture.vue`（僅開頭）
- `README.md`

## 概觀

上傳圖片建立非同步轉換任務（Job），輪詢狀態，比較原圖與結果圖。需要 `IMAGE_TOON` 模組；**線上限定，不接離線同步**（`README.md`）。
路由：`/image-transforms`（上傳 + 列表）、`/image-transforms/:id`（詳情），都在 MainLayout 下，`requiresAuth` + `requiredModule: IMAGE_TOON`。
API 全在 `/v1/image-transforms`：`GET`（列表）、`GET /options`、`GET /:id`、`POST`（multipart）、`DELETE /:id`。
Job 狀態：`pending`（處理中）、`succeeded`、`failed`。後端同時 `pending` 上限為 3，超過回 400 `BIZ_RULE_VIOLATION`（`MAX_PENDING_IMAGE_TRANSFORMS`）。

## 1. 載入選項與送出

```mermaid
sequenceDiagram
    participant V as ImageTransformHomeView
    participant C as useImageTransformCreate
    participant API as imageTransformAPI
    participant BE as 後端

    V->>C: 建立（可帶 preset）
    C->>API: getOptions()
    API->>BE: GET /v1/image-transforms/options
    BE-->>C: styles（含 defaults）+ limits
    C->>C: 套初始選擇：preset → 目前選取 → 第一個風格
    Note over C: preset 的風格已停用 → warning<br/>「原本的風格已停用」並改用其他風格

    V->>C: selectFile(file)
    C->>C: validateImageUpload（大小上限 50 MB、格式）
    alt 不合規
        C-->>V: ElMessage.warning，不接受檔案
    else 合規
        C->>C: 建立本機預覽 object URL
    end

    V->>C: submit()
    C->>C: file.arrayBuffer() 先讀進記憶體
    alt 讀取失敗
        C-->>V: error「讀取圖片失敗，請重新選擇圖片」
    else 成功
        C->>API: create(file, style_id, 只含被改過的參數)
        API->>BE: POST /v1/image-transforms（multipart，逾時 300 秒）
        BE-->>C: Job（status = pending）
        C-->>V: success「已送出，正在處理中」並回傳 Job
        V->>V: router.push 到 ImageTransformDetail
    end
```

- 只送「與表單預設值不同」的參數，其餘交給後端沿用風格預設，避免預設值超出使用者範圍時被 422 擋下；`seed` 留空代表隨機。
- 先把檔案讀進記憶體是為了 Android 相簿／相機的延遲讀取 content URI（程式碼註解）。
- 失敗時錯誤碼 `RES_NOT_FOUND`（風格在頁面開著時被停用或刪除）會重新載入選項。其他 400／403／422／429／503 由全域 `handleError` 顯示後端訊息。

## 2. 輪詢狀態

`useImageTransformPoller(tick)` 被詳情頁與列表頁共用；`tick` 回傳 `true` 表示還要繼續。

```mermaid
stateDiagram-v2
    [*] --> 停止
    停止 --> 輪詢中_快: start()
    輪詢中_快 --> 輪詢中_慢: 超過 30 秒
    輪詢中_快 --> 暫停: 頁面隱藏
    輪詢中_慢 --> 暫停: 頁面隱藏
    暫停 --> 輪詢中_快: 回到頁面，立即補跑一次
    輪詢中_快 --> 停止: tick 回傳 false
    輪詢中_慢 --> 停止: tick 回傳 false
    輪詢中_快 --> 停止: 元件卸載
    輪詢中_慢 --> 停止: 元件卸載
```

| 項目         | 值                                                      |
| ------------ | ------------------------------------------------------- |
| 前 30 秒間隔 | 5 秒（`POLL_INTERVAL_MS`）                              |
| 30 秒後間隔  | 25 秒（`POLL_BACKOFF_INTERVAL_MS`）                     |
| 排程方式     | `setTimeout` 串接，上一次 `tick` 結束才排下一次，不重疊 |
| 手動重新整理 | `runNow()`：輪詢中立刻補查一次，不重設退避計時          |

- 回到頁面時是「立即補跑一次再繼續」，退避計時 `startedAt` 不會重設（`start()` 才設）。
- 狀態圖中的「暫停」是程式行為的描述（`isPolling` 仍為 true、只是清掉計時器），程式碼沒有獨立的暫停狀態變數。

## 3. 詳情頁

```mermaid
flowchart TB
    mount["onMounted → fetchJob"] --> valid{"id 是正整數？"}
    valid -- 否 --> nf["notFound = true"]
    valid -- 是 --> load["loadOnce：GET /:id"]
    load -- "RES_NOT_FOUND" --> nf
    load -- 其他錯誤 --> intr["isPollInterrupted = (原本是 pending)<br/>顯示錯誤，提供手動重新整理"]
    load -- 成功 --> st{"status"}
    st -- pending --> poll["start() 輪詢"]
    st -- "succeeded／failed" --> done["停止輪詢"]
    poll --> load2["tick = loadOnce"]
    load2 --> st
    refresh["手動重新整理 refreshJob"] --> run{"輪詢中？"}
    run -- 是 --> runnow["runNow()"]
    run -- 否 --> mount
    del["刪除"] --> chk{"Job 存在且不是 pending？"}
    chk -- 否 --> noop["不動作"]
    chk -- 是 --> cd["confirmAndDelete → DELETE /:id"]
    cd -- 成功 --> after["stop()、清掉 job、<br/>router.replace 回首頁"]
```

- `pending` 的 Job **不能刪除**（詳情與列表都擋）。
- 成功刪除後，只有在元件仍存活時才 `router.replace`（`!isDisposed`），避免等待期間離開頁面又被強制導回（對應 `git log` 的 `fix(image-transform): 刪除等待期間離開詳情頁時不再強制導頁`）。
- 「用相同設定再轉一次」：`buildPresetQuery(job)` 把風格與參數放進首頁 query；試跑（`is_trial`）、沒有風格、或舊資料（`params` 為 null）無法重現，回傳 null，按鈕不顯示。首頁用 `parsePresetQuery` 解析，缺欄位或格式不對就忽略整組設定。

## 4. 列表頁

```mermaid
sequenceDiagram
    participant V as HomeView
    participant L as useImageTransformList
    participant B as useBaseList
    participant P as Poller
    participant BE as 後端

    V->>L: 掛載 → fetchData
    L->>B: list（每頁 20 筆）
    B->>BE: GET /v1/image-transforms
    BE-->>B: 分頁 items
    B-->>L: list 變更
    L->>L: watch(list)：有 pending → start()，否則 stop()
    loop 輪詢
        P->>L: refreshPendingItems
        L->>BE: 對每個 pending id 平行 GET /:id（最多 3 筆）
        L->>L: 以 id 對回目前列表（換頁後舊結果自然被忽略）
    end
    V->>L: handleDelete(id)
    L->>B: handleDelete（確認文案 IMAGE_TRANSFORM_DELETE_CONFIRM）
    B-->>L: 成功
    L->>L: 若是最後一頁最後一筆且 page > 1 → 回上一頁
```

- 列表不整頁重抓，只輪詢 `pending` 的那幾筆。
- `isPendingLimitReached` 只在第 1 頁算得準（列表新到舊，`pending` 只會出現在最前面），其他頁一律 `false`，最終仍以後端 400 為準。

## 觀察

- 刪除確認文案寫明「未被使用的原圖與結果圖也會一併刪除；已被其他內容使用的圖片會保留」，對應後端 known-design §63 的快照圖片決議（後端 `git log` 有 `docs(known-design): 補記刪除圖片轉換紀錄路徑沿用 §63 快照圖片決議`）。
- 輪詢錯誤只中斷輪詢、不清掉已顯示的 Job，改由 `isPollInterrupted` 讓畫面提供手動重新整理。

## 待確認

- `ImageTransformUploadForm.vue`、`ImageTransformCompare.vue`、`ImageTransformJobCard.vue` 的互動細節未讀，圖中的「進階設定」與比較功能只依 composable 與 prop 名稱推斷。
- 後端實際的 Redis Stream 任務流程見後端 `features/image_transform.md`，前端看不到；Job 失敗原因欄位（`failed` 時顯示什麼）未讀 `types/index.ts`。
- `types/index.ts` 的 `ImageTransformRead`、`ImageTransformOptions` 欄位只依 composable 用到的部分描述。
- `ImageTransformHomeView.vue` 只用 grep 看了 `router` 與 `preset` 相關行，上傳完成後 `router.push` 到詳情頁是依第 39 行推得。
