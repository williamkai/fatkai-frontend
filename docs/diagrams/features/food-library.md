# food-library 功能流程

來源檔案：

- `src/features/food-library/routes.ts`
- `src/features/food-library/api/index.ts`
- `src/features/food-library/composables/useFoodLibraryPage.ts`
- `src/features/food-library/composables/useFoodList.ts`
- `src/features/food-library/offline/catalogStack.ts`、`types.ts`
- `src/composables/useCatalogLibraryPage.ts`
- `src/composables/useCatalogLocalFirstCreate.ts`
- `src/composables/useCatalogImageUpload.ts`
- `src/composables/useCatalogUploadPermission.ts`
- `src/offline/mirror/createCatalogOfflineStack.ts`
- `README.md`

## 概觀

食物資料庫：公開食物 Wiki、建立根項目、個人 Fork。路由 `/food-library`，`requiresAuth` + `requiredModule: FOOD_LIB`。
API（`/v1/food-items/`）：`POST`、`GET`（列表）、`GET /sync`（所有 Public + 自己的 Private，含已刪除）、`GET /:id`、`PATCH /:id`、`DELETE /:id`、`PATCH /:id/image`（multipart，逾時 120 秒）。
**建立即分支**：使用者新增食物時，後端回傳的是使用者自己的**私人 Fork**；代表圖片則綁到**公開根項目**（`parentId ?? serverId`）。
`routes.ts` 以 side-effect `import './offline/registerSync'` 在 App 啟動時註冊同步進入點。
目錄型鏡像的一般機制（只有 `pending_create`、編輯與刪除一律走線上、推送鎖、`resolveServerId`、負數合成 id）見[第 6 層](../06-local-mirror.md) §7。與 [exercise-library](./exercise-library.md) 共用同一套堆疊。

## 1. 元件分層

食物庫管理頁是**三層組合**，與其他 feature 不同：

```mermaid
flowchart TB
    view["FoodLibraryView"] --> page["useFoodLibraryPage<br/>食物特有：欄位映射、排序欄位、引用檢查、提示文字"]
    page --> shared["useCatalogLibraryPage（全站共用）<br/>本機優先分流、scope、排序分頁、本機刪除、編輯／上傳分流"]
    page --> online["useFoodList<br/>純線上：useBaseList + 建立／更新／刪除"]
    page --> sync["useFoodCatalogSync = foodCatalogStack.useCatalogSync()"]
    shared --> online
    shared --> sync
    shared --> create["useCatalogLocalFirstCreate"]
    shared --> perm["useCatalogUploadPermission"]
    stack["foodCatalogStack<br/>createCatalogOfflineStack 的唯一組裝點"] --> sync
```

- `useFoodList` 刻意維持純線上行為，因為 `useDietLogManagerFlow` 等其他消費者仍直接使用它。
- 食物庫與動作庫原本各有一份幾乎逐行相同的頁面實作（CAT-OPT-03），現在差異只剩設定物件。

## 2. 讀取：本機或線上

```mermaid
flowchart LR
    m{"shouldReadLocalMirror？<br/>（useModuleSyncMode）"} -- 是 --> loc["refreshLocal：<br/>有關鍵字 → searchOffline，否則 listOffline<br/>→ 依 scope 篩選 → 排序 → 前端分頁"]
    m -- 否 --> on["useFoodList.fetchFoods<br/>GET /v1/food-items/（scope、sort、分頁由伺服器處理）"]
```

| 項目                     | 本機模式                                                                                                      | 線上模式                                               |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 預設查詢                 | `scope: 'smart'`、每頁 12 筆                                                                                  | `scope: 'smart'`、`sort_by: updated_at`、`order: desc` |
| 搜尋                     | 名稱或品牌包含關鍵字（轉小寫）                                                                                | 伺服器                                                 |
| 可用排序欄位             | `updated_at`、`calories`、`protein`、`fat`、`carbohydrates`；`created_at` 本機沒有對應資料，退回 `updated_at` | 伺服器                                                 |
| 舊資料 `updated_at` 缺值 | 當最舊（空字串）處理                                                                                          | –                                                      |
| 請求保護                 | `localRefreshGeneration` latest-wins；讀取失敗保留舊清單並提示（L-089、L-095）                                | `useBaseList` 的 `fetchGen`                            |

- `smart` scope 要排除「已 Fork 過的公開來源」，需要真實的 `serverId`／`parentId`，所以本機模式保留原始 record 而不是只留映射後的 item（`item.id` 是合成值）。
- 切換模式時查詢參數物件用 `useModeSwitchedReactive` 在本機與線上兩份之間切換。

## 3. 新增

```mermaid
flowchart TB
    sub["submitForm(data, imageFile?)"] --> ed{"正在編輯？"}
    ed -- 否 --> rm{"本機優先模式？"}
    rm -- 否 --> on["useFoodList.submitForm → POST<br/>成功且有圖片且有上傳權限 → 上傳到公開根項目"]
    rm -- 是 --> lf["createLocalFirst"]
    lf --> co{"canCreateOnline？<br/>模組為 synced ∧ 瀏覽器在線 ∧ 伺服器可用"}
    co -- 否 --> off["createOffline：存 pending_create 草稿<br/>success「食物已新增（本機儲存，未同步）」"]
    co -- 是 --> of["createOnlineFirst（見第 6 層 §7）"]
    of -- rejected --> rj["toast 錯誤，對話框保持開啟"]
    of -- draft --> dr["markServerUnavailable<br/>warning「已先存在本機」（有圖片則提示圖片未上傳）"]
    of -- synced --> ok["success「食物已新增」→ 上傳圖片（若有）→ updateImageUrl 寫回鏡像"]
```

- **圖片不跟草稿一起存**（不把 Blob 放進 Dexie）：降級成草稿時明確提示圖片未上傳，同步後可在卡片上補傳。
- 圖片上傳成功但本機鏡像更新失敗時，只提示「圖片已上傳，但本機資料尚未更新，同步後會顯示」，不讓建立回報失敗（L-077）。
- 新增表單能否附圖（`canAttachImageOnCreate`）：要同時有 `FOOD_LIB` 與 `FILES` 模組，且這次新增會先打 API。

## 4. 編輯

```mermaid
flowchart TB
    open["openEdit(item)"] --> rm{"本機優先模式？"}
    rm -- 否 --> o1["線上 editingItem = item"]
    rm -- 是 --> rec["用 client_uuid 查本機 record"]
    rec --> has{"record.serverId 不為 null？"}
    has -- 是 --> o2["把 item.id 換成真正的 serverId<br/>→ 走線上編輯"]
    has -- 否 --> o3["保留負數合成 id → 走本機草稿編輯"]
    o1 --> sub
    o2 --> sub
    o3 --> sub["submitForm"]
    sub --> neg{"editingItem.id < 0？"}
    neg -- 是 --> lu["localUpdateForm：updateOffline<br/>success「食物已更新（本機儲存，未同步）」"]
    neg -- 否 --> up["online.submitForm → PATCH"]
    up --> pt["成功且對話框已關閉 → updateOffline(clientUuid, 欄位)<br/>把結果 patch 回本機鏡像，不再多打一次同步 API"]
```

- **已同步項目一律走線上編輯**：它們本質是共筆 wiki 內容，離線編輯會有跨使用者衝突，所以目錄沒有 `pending_update`。
- 進入編輯前 `editingRecordClientUuid` 要先記下，因為 `online.submitForm` 成功時會把 `editingItem` 清空。切回線上模式時要清掉這個值，否則會把內容 patch 到舊的那一列。

## 5. 刪除

```mermaid
flowchart TB
    del["handleDelete(id)"] --> rm{"本機優先模式？"}
    rm -- 否 --> on["online.handleDelete（confirmAndDelete + DELETE）"]
    rm -- 是 --> rec["查這筆 record"]
    rec --> sv{"有 serverId？"}
    sv -- 是 --> od["線上刪除成功 → removeByClientUuid + refreshLocal<br/>不等下次背景同步"]
    sv -- 否 --> loc["handleDeleteLocal"]
    loc --> dl{"在 localDeletableSet？<br/>（從未推送 ∧ 沒有本機飲食紀錄引用）"}
    dl -- 否 --> no["info「已同步或正被本機飲食紀錄使用，離線狀態下無法刪除」"]
    dl -- 是 --> cf["confirmAndDelete：確認框顯示期間再查一次"]
    cf --> c1{"仍是從未推送？"}
    c1 -- 否 --> n2["info「這筆食物已同步」"]
    c1 -- 是 --> c2{"仍沒有被引用？（M-004）"}
    c2 -- 否 --> n3["info 並 refreshLocal"]
    c2 -- 是 --> rmv["removeByClientUuid → refreshLocal<br/>success「已刪除本機食物」"]
```

- 引用檢查來自 `diet-log` 的 `isFoodReferencedLocally`（`food-library → diet-log` 依賴，見第 3 層）。
- 確認框顯示期間狀態可能改變，所以刪除前**以當下狀態為準再檢查兩次**（已同步？被引用？），不信任開啟時的快取。

## 6. 代表圖片上傳

```mermaid
flowchart TB
    perm{"canUploadImage(clientUuid)"} --> a{"有 FOOD_LIB 與 FILES 模組？"}
    a -- 否 --> x["不可上傳"]
    a -- 是 --> b{"線上模式？"}
    b -- 是 --> ok["可上傳"]
    b -- 否 --> c{"本機 record 有 serverId？"}
    c -- 是 --> ok
    c -- 否 --> x
    ok --> up["handleUploadImage(id, file)"]
    up --> chk["useCatalogImageUpload：<br/>離線擋下、上傳中擋下、validateImageUpload"]
    chk --> api["PATCH /v1/food-items/:id/image"]
    api --> url["回傳 url → 樂觀更新 list；<br/>本機模式另外 updateImageUrl 寫回鏡像（合成 id 對不上 list）"]
```

- 本機模式下畫面的 `id` 是合成負數，上傳前要換回真正的 `serverId`；`canUploadImage` 已保證走到這裡一定是已同步項目。

## 7. 同步

- 註冊：`registerModuleSync(FOOD_LIB, …)`（`foodCatalogStack`，`syncModuleKey: 'foodCatalog'`）；目錄快取「**永遠背景同步，不獨立詢問**」（`useSyncPreferenceOnboarding` 註解），因此不出現在同步偏好精靈的 4 個模組。
- 手動 `syncNow`：`shouldUseOnlinePath`（PWA ∧ 在線 ∧ 同步開關）且有模組權限才執行，先 `pushAllPending` 再 `syncFromServer`；連不上（`status === 0`）不提示。
- 食物庫同步失敗文案：「食物庫同步失敗，請稍後再試」。

## 觀察

- 同一頁的「新增、編輯、刪除、上傳」四個動作都各有「本機草稿／已同步」兩條路，判斷依據是**這一筆有沒有 `serverId`**，而不是整頁的讀取模式。這是閱讀 `useCatalogLibraryPage` 時最容易漏掉的原則。
- `diet-log` 與 `food-library` 互相依賴：`food-library → diet-log`（引用檢查，1 條）、`diet-log → food-library`（14 條，見第 3 層），耦合度高。

## 待確認

- `FoodLibraryView.vue`、`FoodCard`、`FoodFormDialog`、`FoodListToolbar` 的畫面行為未讀；`localDeleteVisibility` 如何影響卡片刪除按鈕只依 composable 註解。
- `catalogScope.ts` 中 `smart`／其他 scope 的完整規則未讀，只知道 `smart` 會排除已 Fork 的公開來源。
- `mirrorToFoodItem` 的映射細節（含合成 id 的產生）未讀。
- `useFoodImageUpload` 只確認它包裝 `useCatalogImageUpload`，未讀細節。
- 後端「建立即分支」與 Fork 規則見後端 `features/nutrition.md`，前端只看得到結果。
