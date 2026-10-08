# 第 6 層：本機鏡像機制（Local Mirror）

來源檔案：`src/offline/storage/db.ts`、`src/offline/mirror/createMirrorTableHelpers.ts`、`src/offline/mirror/mirrorRevision.ts`、`src/offline/mirror/onlineMutation.ts`、`src/offline/mirror/useMirrorSyncPwaGated.ts`、`src/offline/sync/pullSyncCursor.ts`、`src/offline/sync/syncOrchestrator.ts`、`src/offline/mode/useModuleSyncMode.ts`、`src/features/body-metric/offline/*.ts`（作為參考實作）。

這份補充[第 5 層](./05-cross-cutting.md) §4、§5 沒展開的**資料列層級**機制。第 5 層回答「什麼時候同步」，這份回答「一筆資料在本機長什麼樣、怎麼和伺服器對齊」。各 feature 的離線差異見 [body-metric](./features/body-metric.md)（參考實作）及其他 feature 文件。

## 概觀

- 全站只有一個 Dexie 實例（`offlineDb`），所有鏡像表都沒有 `userId` 欄位；換使用者時整批清空（見[第 5 層](./05-cross-cutting.md) §1 的 `ensureLocalMirrorOwnership`）。
- 每筆鏡像資料用 **`clientUuid`** 當主鍵，伺服器 id（`serverId`）可能為 `null`（尚未推送成功過）。同一筆資料從建立到刪除，`clientUuid` 全程不變。
- 共用元件：`createMirrorTableHelpers`（表層 CRUD 與 compare-and-set）、`createPagedPullSync`（分頁游標）、`useMirrorSyncPwaGated`（composable 骨架）、`onlineMutation`（線上直送的版本憑證）。每個 feature 自己提供 `mirrorRepository`、`pullSync`、`pushQueue`、`registerSync`。
- 共有 10 個 Pull sync 子資源：body-metric、diet-log、workout-log、food／exercise 目錄各 1，finance 5 個（`createMirrorTableHelpers.ts` 註解）。

## 1. 列的同步狀態

```mermaid
stateDiagram-v2
    [*] --> pending_create: createDraft（本機新增）
    [*] --> synced: Pull sync 從伺服器抓回
    pending_create --> synced: 推送成功（版本相符）
    pending_create --> pending_create: 編輯（serverId 仍為 null）
    pending_create --> [*]: 刪除（從未同步，直接移除）
    synced --> pending_update: 編輯
    synced --> pending_delete: 刪除
    pending_update --> synced: 推送成功（版本相符）
    pending_update --> pending_update: 再編輯，localRevision + 1
    pending_delete --> [*]: 推送成功，或 404（別台已刪）
    pending_create --> blocked: 400／422／403
    pending_update --> blocked: 400／422／403
    pending_create --> conflict: 409
    pending_update --> conflict: 409
    blocked --> pending_create: retryBlocked（serverId 為 null）
    blocked --> pending_update: retryBlocked（有 serverId）
    blocked --> pending_delete: retryBlocked（原本是刪除意圖）
    conflict --> pending_create: 使用者編輯後重送
    conflict --> pending_update: 使用者編輯後重送
```

- `pending_delete` 遇到 400／422 **不轉 `blocked`**，保留刪除意圖，避免 `retryBlocked` 把刪除改成更新。403 才會把刪除擋成 `blocked`，且記下 `blockedFrom: 'pending_delete'`，`retryBlocked` 才會重送刪除（L-073）。
- 編輯一律視為「使用者已修正」，會清掉 `conflict`／`blocked` 回到待送出。
- `listPending` = 所有 `syncStatus !== 'synced'` 的列，用於 push queue 與「待同步 N 筆」badge。
- 狀態名稱以 body-metric 的 `BodyMetricSyncStatus` 為準；其他 feature 的狀態集合是否完全相同未逐一核對。

## 2. 推送（push）結果對照

`pushQueue` 逐筆處理草稿，依 HTTP 結果決定下一步。以 body-metric 為例：

| 情境                                             | 結果           | 本機動作                                             |
| ------------------------------------------------ | -------------- | ---------------------------------------------------- |
| `pending_create` 成功                            | `ok`           | 以伺服器回應為權威值標成 `synced`（compare-and-set） |
| 推送期間使用者把該筆從未同步的草稿刪了（`gone`） | `ok`           | 補刪伺服器剛建立的孤兒紀錄，否則下次 pull 會讓它復活 |
| `pending_update` 沒有 `serverId`                 | `skip`         | 不動                                                 |
| `pending_delete` 沒有 `serverId`                 | `ok`           | 直接移除本機列，不呼叫 API                           |
| `pending_update`／`pending_delete` 收到 404      | `ok`           | 視為別台已刪，移除本機列                             |
| 連不上伺服器                                     | `network-down` | 整批中止，其餘留給下次                               |
| 400／422                                         | `skip`         | 非刪除 → `blocked`；刪除 → 維持 `pending_delete`     |
| 409                                              | `skip`         | `conflict`                                           |
| 403                                              | `skip`         | `blocked`                                            |
| 其他錯誤                                         | 重新拋出       | 由呼叫端的 catch 處理                                |
| 2xx 但 `result: false`                           | `skip`         | 保留本機意圖                                         |

`pushAllPending` 回傳 `{ networkDown }`；呼叫端（orchestrator 或手動同步）遇到 `networkDown` 會 `markServerUnavailable()` 並**跳過**接下來注定失敗的 pull。

## 3. 版本憑證（compare-and-set）

問題：推送或線上直送在途中，使用者又編輯或刪除同一列。回應晚到時不能把較新的本機狀態蓋掉，也不能讓已刪除的列復活（M-003、M-013、M-014）。

```mermaid
sequenceDiagram
    participant U as 使用者操作
    participant T as 鏡像表
    participant API as 後端

    U->>T: 建立／編輯／刪除草稿 → localRevision = r
    Note over T: 只有「使用者意圖造成的本機寫入」才 +1<br/>推送／拉取的狀態回寫不 bump
    T->>API: 推送（快照版本 = r）
    U->>T: 等待期間又編輯 → localRevision = r + 1
    API-->>T: 成功回應
    alt 版本仍為 r
        T->>T: 套用伺服器權威值，標成 synced
    else 版本已前進
        T->>T: 只帶入 serverId 等身分欄位<br/>狀態改 pending_update（刪除意圖維持 pending_delete）
    else 該列已不存在
        T->>T: gone（create 情境補刪孤兒）
    end
```

線上直送（不經草稿）同理：送出前 `beginOnlineMutation` 領憑證（版本 +1），回應回來 `applyOnlineResponse` 只在版本仍相符時整列覆寫，否則丟棄；該列不在鏡像裡（沒有憑證）則直接 `upsertFromServer`。

`localRevision` 是選填欄位、不建索引，舊資料視為 0，因此**不需要升 Dexie schema 版本**。

## 4. 拉取（pull）

`createPagedPullSync({ metaKey, fetchPage, applyItem })` 為 10 個子資源共用。

```mermaid
flowchart TB
    start["syncFromServer(forceFull?)"] --> lock{"同 metaKey 已有進行中的一輪？"}
    lock -- "是，且不需 forceFull" --> share["共用同一個 promise"]
    lock -- "是，但這次要 forceFull" --> wait["等現有那輪結束（不論成敗）<br/>再補跑 forceFull"]
    lock -- 否 --> cur["讀游標 since<br/>（forceFull 則為 undefined）"]
    wait --> cur
    cur --> p1["第 1 頁：since − 60 秒回看<br/>offset 分頁"]
    p1 --> fetch["fetchPage"]
    fetch -- "result 為 false" --> inc["incomplete = true，停止"]
    fetch -- 成功 --> loop["逐筆 applyItem"]
    loop --> out{"outcome"}
    out -- applied --> upd["更新本輪最新 updated_at"]
    out -- "skipped-local-pending<br/>skipped-unresolved" --> inc2["incomplete = true，繼續下一筆"]
    upd --> more{"本頁筆數 = perPage（100）？"}
    inc2 --> more
    more -- 是 --> kp["下一頁：keyset<br/>since = 最後一筆 updated_at<br/>after_id = 最後一筆 id，page 固定 1"]
    kp --> fetch
    more -- 否 --> fin{"incomplete？"}
    fin -- 是 --> err["拋出 SyncIncompleteError<br/>不保存游標，下次整輪重試"]
    fin -- 否 --> save["游標 = max(原游標, 本輪最新 updated_at)"]
    save --> mark{"since 為 undefined？"}
    mark -- 是 --> rep["標記修復版本完成<br/>（{metaKey}::pullSyncRepairV1）"]
```

| 設計                                             | 原因                                                                                                                                                                                |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 整輪成功才保存游標                               | 原本每頁成功就推進游標，中斷重試會永久跳過同一批次裡同 `updated_at` 但尚未下載的資料（M-FS-01）                                                                                     |
| 第一頁回看 60 秒                                 | 後端 `updated_at` 是交易**開始**時間，較早開始、較晚提交的寫入會帶比游標更舊的時間，嚴格 `>` 永遠拉不到（M-017）。本地寫入以 id 冪等 upsert（含 tombstone），重複收到不會產生重複列 |
| 第二頁起 keyset（`updated_at` + `id`）           | 避免翻頁途中已讀資料被更新、offset 位移導致後面資料被跳過（後端 known-design §60）                                                                                                  |
| 游標取 max                                       | 回看後本輪見過的最大時間可能小於已存游標，避免游標倒退                                                                                                                              |
| `applyServerItem` 遇本機有非 `synced` 草稿就跳過 | Pull（尤其是整輪重拉）不能蓋掉尚未送出的草稿；跳過會讓本輪「不完整」，草稿送出後下輪再拉                                                                                            |
| `deleted_at` 不為 null → 刪除本機列              | 伺服器的刪除以 tombstone 形式出現在 `/sync`                                                                                                                                         |
| 互斥鎖（`runExclusive`）                         | 手動同步與背景 orchestrator 呼叫同一個匯出的 `syncFromServer`，天然共用同一把鎖。只防同一個 JS 環境內的重入，**防不了多分頁**（已知且接受的限制）                                   |
| 舊裝置補漏（A4）                                 | 每個子資源有一次性的 `pullSyncRepairV1` 標記；尚未完成且沒有待送草稿時，orchestrator 強制整輪重拉一次                                                                               |

## 5. 三層「要不要走本機」的判斷

同一個問題在三個層級各有一個函式，容易混淆：

| 問題                              | 函式                                          | 依據                                                                                                                          |
| --------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 這個模組在這台裝置是哪一態？      | `useModuleSyncMode(code).mode`                | 模組權限 ∩ PWA standalone ∩ 同步開關（見[第 5 層](./05-cross-cutting.md) §4）                                                 |
| 畫面該讀本機鏡像還是打 API？      | `shouldReadLocalMirror`                       | `isLocalOnly` ∨ 裝置偏好 ∨（PWA 且有權限且 API 目前連不上）                                                                   |
| 這次寫入該直送 API 還是先存本機？ | `useMirrorSyncPwaGated().shouldUseOnlinePath` | 非 PWA：**一律 `true`**（斷線就讓 API 失敗顯示錯誤，不 fallback 寫本機）；PWA：`isOnline ∧ isSyncEnabled ∧ isServerAvailable` |

重點：**讀與寫分開判斷**。例如 body-metric 在 `shouldReadLocalMirror` 為真時讀鏡像，但寫入仍走 `shouldUseOnlinePath` 決定的線上路徑，成功後再把回應寫回鏡像（`applyOnlineResponse`）；連線失敗時 PWA 才降級存本機草稿。

## 6. 手動同步（`useMirrorSyncPwaGated.syncNow`）

```mermaid
sequenceDiagram
    participant UI as 「立即同步」
    participant S as syncNow
    participant Q as pushAllPending
    participant P as syncFromServer
    participant A as serverAvailability

    UI->>S: 觸發
    S->>S: 已在同步中、shouldUseOnlinePath 為 false、<br/>或沒有模組權限 → 直接返回
    S->>Q: 先推本機草稿
    Q-->>S: { networkDown, notice? }
    S->>UI: notice → warning（背景同步不提示）
    alt networkDown
        S->>A: markServerUnavailable
        Note over S,P: 跳過 pull
    else
        S->>P: 再拉伺服器異動
        P-->>S: 若連不上 → markServerUnavailable；其他錯誤 toast
    end
    S->>S: refreshDrafts()
```

- **先推後拉，伺服器永遠權威**：避免拉下來的舊資料蓋掉剛推上去、鏡像裡還沒反映的內容。
- 沒有模組權限時（撤權後同步偏好仍可能是開啟）本機草稿保留、不送任何同步 API（M-029）。

## 7. 目錄型鏡像（food-library、exercise-library）

食物庫與動作庫的鏡像與前述「個人紀錄」不同：它是**公開 wiki 目錄的本機快取**（所有公開項目 + 自己的私人項目），加上「離線手打自訂項目」的 push queue。兩者用 `createCatalogOfflineStack` 組裝，差異只剩欄位映射、API、模組代碼與提示文字。

| 差異             | 個人紀錄（body-metric…）                                                    | 目錄（food／exercise）                                                                                          |
| ---------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 內容             | 自己的紀錄                                                                  | 全站公開項目 + 自己的私人／Fork                                                                                 |
| 本機可產生的狀態 | `pending_create`／`pending_update`／`pending_delete`／`conflict`／`blocked` | 只有 `pending_create`（離線手打）、`synced`、`conflict`、`blocked`；**沒有** `pending_update`／`pending_delete` |
| 編輯             | 本機草稿或鏡像列原地標記                                                    | 已同步項目一律走線上（共筆 wiki 內容）；本機草稿（`pending_create`）直接改欄位                                  |
| 刪除             | 標 `pending_delete` 待推送                                                  | 已同步項目一律走線上；只有「從未推送且沒有本機紀錄引用」的草稿可本機直接刪                                      |
| 離線挑選既有項目 | –                                                                           | 不需新增任何列，直接用挑到的 `serverId` 建立飲食／訓練紀錄，伺服器建立當下自動 Fork                             |
| Pull sync 範圍   | 自己的紀錄                                                                  | 所有 Public + 自己的 Private（含已刪除）                                                                        |

```mermaid
flowchart TB
    c["使用者手打自訂項目"] --> m{"本機優先模式且連線正常？"}
    m -- 是 --> on["createOnlineFirst<br/>先產生 clientUuid，帶進 payload 打 API"]
    on -- 成功 --> syn["寫成 synced 列"]
    on -- "連不上伺服器" --> dr["改存本機草稿 pending_create<br/>沿用同一個 clientUuid，之後 push 由後端冪等處理"]
    on -- 伺服器拒絕 --> rej["rejected：本機什麼都沒寫"]
    m -- 否 --> off["createOfflineRecord → pending_create<br/>一律建立為公開項目"]
    dr --> push["pushDraft"]
    off --> push
    push --> r{"結果"}
    r -- 成功 --> ms["markSynced：serverId、isPublic、parentId、updatedAt"]
    r -- 403 --> bl["blocked"]
    r -- 409 --> cf["conflict（保留給意外衝突；同名手打項目現在由後端自動 Fork，正常不會 409）"]
    r -- "連不上" --> nd["network-down，整批中止"]
```

- **每筆 `clientUuid` 一把推送鎖**（`inFlightPushes`）：背景同步與使用者操作（例如把剛離線建立的項目拿去記飲食）可能同時對同一筆未推送草稿呼叫 `pushDraft`；後端雖有冪等，仍避免多打一次 API。
- **`resolveServerId`**：飲食／訓練紀錄引用目錄項目時，若項目還沒有 `serverId` 就先推送它。斷線時**拋出「連不上伺服器」而不是回傳 `null`**（`null` 代表「真的解析不到」），呼叫端才能改存本機草稿而不是誤報找不到。
- **`blockDependencyPushWhenSyncDisabled`**：只有動作庫開啟。因為建立動作會產生全站可見的公開項目，若動作庫同步開關是關的，為了解析訓練紀錄的依賴而推送草稿會被拒絕並拋 `CatalogSyncDisabledError`，不偷偷呼叫建立 API（M-030）。
- **數字 id 的兩種來源**：畫面上的 `item.id` 在本機優先模式是 `localIdFromClientUuid` 產生的**負數合成 id**；正數才是真正的伺服器 id。`resolveByNumericId`／`resolveOnlineNumericId` 負責換回。
- **非 PWA 分頁不執行目錄 pull**：`shouldUseOnlinePath = isPwaStandalone ∧ isOnline ∧ isSyncEnabled`，避免把伺服器資料寫進非 PWA 分頁的 Dexie（與 personal 紀錄的 `useMirrorSyncPwaGated` 不同：後者非 PWA 時 `shouldUseOnlinePath` 為 `true`，這裡為 `false`）。

## 觀察

- 同一套機制被 10 個子資源重用，但 `createDraft`／`updateDraft`／`markSynced` 刻意**不泛化**：它們內嵌各模組的業務計算（BMR、營養素快照、sets 整包替換），泛化只增加間接層（`createMirrorTableHelpers.ts` 註解）。
- finance 使用 `useMirrorSyncLocalOnly`（與 `useMirrorSyncPwaGated` 有意拆開的另一個 factory），行為差異見 [finance 功能流程](./features/finance.md)。
- 圖中「別台已刪」依 pushQueue 註解推得；後端是否確實對已刪除資源回 404 見後端文件。

## 待確認

- 除 body-metric 外，其他 feature 的 `pushQueue` 錯誤對照表未逐一核對，表格以 body-metric 為準。
- `createDraftDeleteHelper` 的內部細節未讀；`createCatalogOfflineStack` 讀完整份，但 `resolveServerIdByClientUuid`、`findByLocalId`、`catalogScope`（smart／scope 篩選）只看到呼叫處。
- `blockedFrom` 在 UI 如何呈現與手動重試入口，屬各 feature 畫面，未讀。
- Dexie `version(1)…version(5)` 各版本新增哪些表，只確認有 5 個版本，未讀 schema 內容。
