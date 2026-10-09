# finance 功能流程

來源檔案：

- `src/features/finance/routes.ts`
- `src/features/finance/api/*.ts`（僅端點清單）
- `src/features/finance/composables/useFinanceAccessMode.ts`
- `src/features/finance/composables/useMirrorSyncLocalOnly.ts`
- `src/features/finance/composables/useFinanceTransactions.ts`（`createTransaction` 與讀取分流段落）
- `src/features/finance/composables/useFinanceDashboard.ts`、`useFinanceReports.ts`（僅開頭與本機建構函式）
- `src/features/finance/composables/useFinancePrivacy.ts`
- `src/features/finance/offline/types.ts`、`registerSync.ts`、`pushQueue.ts`（結構與註解）、`backfillPush.ts`（開頭註解）、`pullSync.ts`（開頭註解）
- `src/features/finance/offline/financeBalance.ts`、`linkedGoalSync.ts`、`defaultCategories.ts`
- `src/features/finance/offline/categoryRepository.ts`（`ensureSeeded`）、`transactionRepository.ts`（`createTransaction`、`updateTransaction`）
- `src/features/finance/views/FinanceView.vue`（開頭）
- `src/offline/mode/useModuleSyncMode.ts`、`src/offline/sync/syncOrchestrator.ts`

## 概觀

記帳理財：帳戶、分類、交易、預算、目標、報表，以及一個儀表板。路由 `/finance`（單一頁面，頁內分頁：儀表板、帳戶、分類、交易、預算、目標、報表），`requiresAuth` + `requiredModule: FINANCE` + **`allowPwaLocalOnlyFallback: true`**。
API（`/v1/finance/…`）：`accounts`（含 `close`、`reactivate`、`partition`）、`categories`（含 `category-defaults`）、`transactions`、`budgets`（含 `summaries`）、`goals`、`dashboard`、`reports/monthly`、`reports/trend`。五個資源各有 `/sync` 端點（帳戶、分類、交易、預算、目標）。
**這是唯一採用「Local-Only」模式的 feature**：多數帳號沒有 `FINANCE` 權限（不在預設模組內），已安裝 PWA 的裝置仍可純本機記帳。其他離線 feature 的 Local Mirror 見[第 6 層](../06-local-mirror.md)；這份只講 Finance 與它們不同的地方。

## 1. 存取模式

```mermaid
stateDiagram-v2
    [*] --> local_only_forced: 沒有 FINANCE 權限（路由靠 allowPwaLocalOnlyFallback 放行 PWA）
    [*] --> local_only_by_choice: 有權限、PWA、同步開關關閉（預設）
    [*] --> synced: 有權限且開啟同步；或非 PWA 分頁有權限
    local_only_by_choice --> synced: toggleSyncWithBackfill(true)
    synced --> local_only_by_choice: 關閉同步
    local_only_forced --> synced: 取得模組權限並開啟同步
```

| 模式                   | 資料位置                     | 後端 API | 畫面橫幅                                                                                           |
| ---------------------- | ---------------------------- | -------- | -------------------------------------------------------------------------------------------------- |
| `local_only_forced`    | 只在本機 Dexie               | 完全不打 | 「目前資料只存在這台裝置，不會上傳到伺服器。沒有記帳理財模組權限，若想跨裝置同步，請先申請權限。」 |
| `local_only_by_choice` | 只在本機 Dexie               | 完全不打 | 「…你已有模組權限，可至設定頁隨時開啟同步。」                                                      |
| `synced`               | 線上為主，PWA 並維持本機鏡像 | 照常     | 無                                                                                                 |

- 路由守衛：沒有 `FINANCE` 權限時，**只有 PWA standalone 才放行**（`allowPwaLocalOnlyFallback && isPwaStandalone`）；一般瀏覽器分頁仍被擋下，走「先申請模組」流程（`routes.ts` 註解）。
- `shouldReadLocalMirror` 為真代表畫面讀本機鏡像：Local-Only，或已同步但裝置偏好讀本機（PWA）。五個子資源都接上這個旗標。
- `useFinanceAccessMode` 是 `useModuleSyncMode(FINANCE)` 的薄封裝（Finance 是該函式廣義化前的第一個使用者），再加上 `toggleSyncWithBackfill`。

## 2. 從 Local-Only 切到同步

```mermaid
sequenceDiagram
    participant U as 使用者
    participant A as useFinanceAccessMode
    participant B as backfillPushToServer
    participant P as pushAllPendingFinance
    participant API as 後端

    U->>A: toggleSyncWithBackfill(true)
    A->>A: 記下 wasLocalOnly；setSyncEnabled(true)
    alt 原本不是 Local-Only，或是在關閉
        A-->>U: 結束（沒有回填）
    else 原本是 Local-Only
        A->>B: 回填「從沒推送過」的全新紀錄
        Note over B: 依 FK：分類（父先於子）、帳戶 → 交易<br/>靠 client_uuid 冪等，中途失敗可重新觸發
        B->>API: 逐筆建立
        A->>P: 補推「已同步過、離線期間被改／刪」的紀錄<br/>（pending_update／pending_delete，M-FINANCE-03）
        P->>API: 依序推送
        alt 有失敗、斷線或未送達
            A-->>U: warning「已推送 N 筆，X 筆失敗、部分異動因斷線尚未送出、Y 筆異動未能送達伺服器」
        else
            A-->>U: success「本機記帳資料已同步到伺服器」
        end
    end
```

- **分類撞名合併**：後端沒有食物庫那種「撞名即自動 Fork」機制，回填時本機分類若與使用者在其他裝置已建的同名、同類型、同父分類撞名，直接重用既有伺服器 id（`loadExistingCategoryIdByKey`），不新建重複的一份。
- 回填完成後本機列保留（`synced`），畫面之後讀線上 API；PWA standalone 在 `synced` 時，五個子資源會由 `syncOrchestrator` 的 pull-sync 持續更新本機快照。
- 回填失敗、斷線、「被伺服器拒絕或被擋下而未送達」三種要**分開呈現**，否則會誤報全部同步成功（M-008）。

## 3. 五個子資源的狀態與推送順序

| 子資源      | 狀態集合                                                | 說明                                                                        |
| ----------- | ------------------------------------------------------- | --------------------------------------------------------------------------- |
| Account     | `synced`、`pending_create`、`pending_update`、`blocked` | **不支援真正刪除**（只有 `close`／`reactivate`），所以沒有 `pending_delete` |
| Category    | 加上 `pending_delete`                                   |                                                                             |
| Budget      | 同 Category                                             | 預算連同 items 是不可切分單位                                               |
| Goal        | 同 Category                                             |                                                                             |
| Transaction | 同 Category                                             |                                                                             |

沒有 `conflict` 狀態；與 body-metric 的 `conflict` 相比，Finance 只有 `blocked`（403）。

`pushAllPendingFinance` 依 FK 順序處理，**最後兩步反過來依賴**：

```mermaid
flowchart LR
    a["1 帳戶<br/>建立／更新"] --> c["2 分類<br/>建立／更新"]
    c --> b["3 預算"] --> g["4 目標<br/>（刪除排最前面）"] --> t["5 交易"] --> cd["6 分類刪除"] --> ac["7 帳戶封存"]
```

| 順序規則                           | 原因                                                                                               |
| ---------------------------------- | -------------------------------------------------------------------------------------------------- |
| 分類刪除排在預算與交易之後         | 分類被交易／預算引用時後端回 409，要等引用它們的刪除先送出                                         |
| 帳戶封存排在交易之後               | 後端 `/close` 之後帳戶不能再記帳，掛在它底下的交易要先推上去                                       |
| 目標：刪除排最前面                 | 同一帳戶「刪舊目標、建新目標」時，後端「一帳戶一目標」的唯一限制才不會擋下建立                     |
| Budget／Transaction 引用分類或帳戶 | 用 `resolveCategoryServerId`／`resolveAccountServerId`：沒有 `serverId` 就立刻推送一次，兩階段解析 |
| 任一筆解析失敗                     | 預算連同 items 整包放棄這次推送                                                                    |
| 分類建立撞 409（同層同名）         | 找伺服器上既有的自訂分類併入（M-025）；找不到或父分類尚未同步則 `blocked`                          |

- 回傳 `{ networkDown, undelivered }`：`undelivered` 是被拒絕或被擋下而未送達的筆數，供「立即同步」與切換同步時回報。
- 註冊：`registerModuleSync(FINANCE, …)` 一個模組、**五個 `subs`**，各自的 `metaKey` 與 `subResourceKey`（`account`／`category`／`budget`／`goal`／`transaction`），因此某一張表變動（通常是交易，最頻繁）不會連帶把幾乎不動的表也整批重拉。另掛 `ensureRepaired: ensureCategoryLinksRepaired`（分類斷鏈修復，每次檢查都嘗試，不看游標）。

## 4. 本機記帳：交易與餘額

Local-Only 時，**前端自己維護帳戶餘額**，必須與後端規則一致（`financeBalance.ts` 註解：「弄錯正負號就是幫使用者算錯錢」）。

```mermaid
sequenceDiagram
    participant V as FinanceTransactionView
    participant T as useFinanceTransactions
    participant R as transactionRepository
    participant D as Dexie（帳戶＋交易 同一個交易）

    V->>T: createTransaction(data)
    T->>T: isLocalOnly → 用本機合成 id 反查帳戶／分類的 clientUuid
    alt 找不到帳戶
        T-->>V: error「找不到該帳戶」
    else
        T->>R: createTransaction(input)
        R->>R: 非 transfer 不可指定轉入帳戶；轉帳來源與目標不可相同；分類型態須與交易型態相符
        R->>D: inBalanceTransaction：applyBalance(+1) 並 put 交易（pending_create）
        Note over D: 帳戶餘額與交易列在同一個 Dexie 交易內<br/>要嘛一起成功，要嘛一起回滾
        R-->>T: record
        T-->>V: success「交易新增成功（本機儲存，未同步）」
    end
```

餘額規則（逐條對照後端 `FinanceTransactionService`）：

```mermaid
flowchart LR
    d["交易金額 delta"] --> k{"類型"}
    k -- "收入／支出／轉帳（現金流）" --> n{"帳戶性質"}
    n -- 資產 --> a["餘額 + delta"]
    n -- 負債 --> l["餘額 − delta<br/>（負債帳戶的餘額代表『欠多少』）"]
    k -- "adjustment_add／adjustment_sub" --> s["直接套用 stored delta<br/>不依性質反轉"]
    a --> chk["四捨五入；負債帳戶不可低於 0"]
    l --> chk
    s --> chk
```

- 更新交易：帳戶與類型不可變；**只有金額真的變動時**才先 `applyBalance(舊, −1)` 再 `applyBalance(新, +1)`（比照後端 `update_transaction`）。
- 刪除已同步過的交易只標記 `pending_delete`，真正刪除等推送成功；儀表板與報表一律**排除** `pending_delete`，否則「刪除」看起來成功了，金額卻還被算進去。
- 已封存帳戶底下的交易：`ArchivedLocalAccountError` 擋下新增；`reactivateAccount` 可重新啟用。

## 5. 讀取：儀表板、報表、清單

| 畫面         | 本機模式                                                                                                                                                           | 線上模式                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------- |
| 交易清單     | `useLocalMirrorLiveQuery` 即時，前端過濾與分頁（`LOCAL_PER_PAGE`）                                                                                                 | API 分頁                         |
| 儀表板       | `buildLocalDashboard`：未封存帳戶、排除 `pending_delete` 的交易／預算／目標；淨值＝資產 − 負債；「本月」用 Asia/Taipei 曆日判斷（對照後端 `_month_range(TPE_TZ)`） | `GET /dashboard/`                |
| 月報表／趨勢 | `buildLocalMonthlyReport`、`buildLocalTrendReport`，比照後端 `GetFinanceReportUseCase`                                                                             | `GET /reports/monthly`、`/trend` |
| 目標進度     | **每次讀取從連結帳戶的即時餘額重新推導** `current_amount` 與 `status`（`buildLinkedGoalSyncUpdate`），不寫回 Dexie；`archived` 是使用者手動設定，不會被自動推翻    | 伺服器算                         |

目標狀態推導：

```mermaid
stateDiagram-v2
    active --> completed: 餘額 ≥ 目標金額
    completed --> active: 餘額 < 目標金額
    archived --> archived: 永遠不被自動推翻
```

進度百分比 = `round(目前 / 目標 × 100, 1)`，夾在 0～100（對照後端 `GoalRead.progress_percentage`）。

## 6. 預設分類的種子

```mermaid
flowchart TB
    e["ensureSeeded()"] --> ex{"本機分類為空？"}
    ex -- 是 --> real["GET /v1/finance/category-defaults/<br/>（不需要 FINANCE 權限）"]
    real -- 成功 --> put["寫入真正的系統分類（含 serverId、icon、color）"]
    real -- 失敗 --> fb["寫入內建扁平清單<br/>8 個支出分類、4 個收入分類，無 icon／color／serverId"]
    ex -- 否 --> sys{"已有 isSystem 的真分類？"}
    sys -- 是 --> done["不處理"]
    sys -- 否 --> retry["每次進分類頁重試 listDefaults()：<br/>成功 → upgradeFallbackSeed；失敗 → 靜默沿用 fallback"]
```

- 內建清單只是離線最後防線，不是預設資料的正式來源；`pullSync` 會在系統分類種好後修復「分類還沒種好前就同步過的交易／預算」的參照斷鏈（`hasSystemCategories`）。

## 7. 帳戶特有：封存、重新啟用、分割

- **封存**（`POST /accounts/{id}/close`）與一般刪除在後端是同一套機制（`deleted_at`），但前端 pull 時**保留該列並標 `isClosed`**，不整列移除：後端交易列表仍會列出已封存帳戶底下的歷史交易，若本機把帳戶刪掉，交易就找不到帳戶而從畫面消失。帳戶清單與儀表板自己濾掉 `isClosed`；「重新啟用」就是下次同步時 `isClosed` 變回 `false`。
- 封存推送：404 視為別台已封存＝完成；後端擋下（例如仍有子帳戶）標 `blocked` 需要使用者處理。
- **分割**（`POST /accounts/{parentId}/partition`）：線上成功後 `mirrorPartitionResult` 把結果寫回本機鏡像；子帳戶階層由 `accountHierarchy` 處理。

## 8. 隱私開關

`useFinancePrivacy`：金額顯示全域開關，`localStorage['finance_amount_hidden']`；**預設隱藏**（只有明確寫成 `'false'` 才顯示），顯示時把金額字串換成 `****`。任何顯示金額的元件都引入它即可統一控制。

## 觀察

- Finance 的 `useMirrorSyncLocalOnly` 與其他 feature 的 `useMirrorSyncPwaGated` 是**有意拆開的兩個 factory**：斷線判斷策略與回傳介面形狀不同，硬塞一個 config 需要太多 optional 欄位。Local-Only 的 `shouldUseOnlinePath` 只有 `isOnline ∧ !isLocalOnly`，沒有「非 PWA 一律為 `true`」那條。
- 「前端自己算餘額」與「前端自己算儀表板／報表」是 Finance 風險最高的移植：`financeBalance.ts`、`buildLocalDashboard`、`buildLocalMonthlyReport` 都需要與後端 `finance_transaction_service.py`、`GetFinanceReportUseCase` 長期保持一致，後端改規則時前端要同步。
- Finance 與其他 Local Mirror 模組的狀態集合不同（無 `conflict`，Account 無 `pending_delete`），在新增通用 UI 時不能假設統一的 `SyncStatus` union。

## 待確認

- 各分頁 View（`FinanceAccountView`、`FinanceBudgetView` 等）與表單對話框的畫面行為、`FinancePageTabs` 的分頁清單只讀了 `FinanceView.vue` 開頭。
- `backfillPush.ts`、`pullSync.ts` 只讀開頭註解；回填的「兩輪分類」與 pull 的 `ensureCategoryLinksRepaired` 內部細節未逐行核對。
- 預算的週期計算（`budgetPeriod.ts`）、預算 items 的結構、信用卡設定（`creditCardSettings`）未讀。
- 帳戶分割（`partition`）的資料變化與 `accountHierarchy` 的規則未讀。
- `useFinanceTransactions` 的 `updateTransaction`／`handleDelete` 線上分支與降級行為只讀行號；Finance 在 `synced` 且 PWA 連不上伺服器時是否降級存本機草稿（如其他模組）未確認。
- 後端 `features/finance.md` 描述的規則（一帳戶一目標、分類階層最多兩層）前端只在註解中引用，未對照。
