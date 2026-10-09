# admin 功能流程

來源檔案：

- `src/features/admin/routes.ts`
- `src/features/admin/api/*.ts`（端點清單）
- `src/features/admin/composables/useAdminNoteReview.ts`
- `src/features/admin/composables/useAdminModule.ts`
- `src/features/admin/composables/useAdminUser.ts`（grep）
- `src/features/admin/composables/useAdminFile.ts`
- `src/features/admin/composables/useAdminFood.ts`、`useAdminExercise.ts`（簽名）
- `src/features/admin/composables/useAdminImageTransformTrial.ts`
- `src/features/admin/composables/useAdminImageTransformStyles.ts`、`useAdminImageTransformModels.ts`（grep）
- `src/layouts/AdminLayout.vue`（`ADMIN_NAV_ITEMS`）
- `src/router/index.ts`、`src/core/types.ts`（`ModuleAccessStatus`）
- `README.md`

## 概觀

管理員後台：使用者、角色、模組權限與申請審核、素材庫檔案、食物／動作公開項目、圖片轉換風格與試跑、筆記審核、測試信件。
路由：`/admin` → `AdminLayout`，`redirect` 到 `/admin/users`；父層 `requiresAuth` + `allowedRoles: [ADMIN]`，各子路由只有 `title`。

| 子路由            | name                    | 導覽標籤               |
| ----------------- | ----------------------- | ---------------------- |
| `users`           | `admin-users`           | 使用者管理             |
| `modules`         | `admin-modules`         | 模組與審核             |
| `roles`           | `admin-roles`           | 角色與權限             |
| `files`           | `admin-files`           | 檔案管理               |
| `notes/pending`   | `admin-notes-pending`   | 筆記管理               |
| `foods`           | `admin-foods`           | 食物庫管理             |
| `food-catalog`    | `admin-food-catalog`    | 食物廠商與分類         |
| `food-import`     | `admin-food-import`     | 食物匯入（選 JSON 檔） |
| `exercises`       | `admin-exercises`       | 動作庫管理             |
| `image-transform` | `admin-image-transform` | 圖片轉換風格           |
| `test-email`      | `admin-test-email`      | 測試信件               |

所有 API 都在 `/v1/admin/…`。前端守衛只做顯示層把關（角色白名單）；真正的授權由後端每支 API 把關（見[第 2 層](../02-routes-and-guards.md)）。
admin 管理的資料大多定義在別的 feature：`admin → exercise-library`（1，type-only）、`admin → food-library`（1，type-only）、`admin → image-transform`（3），見第 3 層。

## 1. 模組權限：申請、核准、撤銷

這是 admin 與 [user 的模組廣場](./user.md) §5 的另一半。

```mermaid
stateDiagram-v2
    [*] --> pending: 使用者申請（POST /users/modules/{code}/apply）
    pending --> active: 管理員核准（grant）
    pending --> rejected: 管理員拒絕（revoke，status 為 pending 時）
    active --> revoked: 管理員撤銷（revoke）
    [*] --> active: 管理員直接授權（grant／grantBulk）
```

- `ModuleAccessStatus` 有四值：`pending`、`active`、`rejected`、`revoked`（`core/types.ts`）。
- `revokeModule(userId, moduleCode, status)` 依目前狀態決定文案：`status === 'pending'` 是「**拒絕申請**」（成功提示「已拒絕申請」），否則是「**撤銷權限**」（「已撤銷權限」）；兩者呼叫同一支 `POST …/modules/users/{userId}/modules/revoke`。
- 撤銷前有 `ElMessageBox.confirm`；取消不會當成錯誤。
- 批次授權：`grantModuleBulk(moduleCode, userIds)` → `POST /v1/admin/modules/grant-bulk`，由 `GrantModuleToUsersDialog`／`GrantModuleBulkDialog` 使用。
- 稽核：`GET /v1/admin/modules/access-logs`（`AdminModuleAudit`，可依狀態篩選）；模組本身的名稱、說明、啟用旗標可 `PATCH /v1/admin/modules/{id}`（`AdminModuleSetting`）。
- 異動生效：被異動的使用者下次 `getMe` 時，`refreshTokenIfSessionDriftedOnUserDetail` 偵測到 `active_modules` 與 session 不同才換證（[user 功能流程](./user.md) §2）；admin 端不會即時通知使用者。

## 2. 使用者與角色

- `GET /v1/admin/users/` 分頁列表；`PATCH /v1/admin/users/{id}/status` 切換 `is_active`；編輯表單可改 `role_id`（`roleOptions` 來自 `GET /v1/admin/roles/`）與 `is_active`。
- 停權／啟用前 `ElMessageBox.confirm`（「確定要停權／啟用帳號「X」嗎？」，標題「狀態變更」）。
- 角色：`GET /v1/admin/roles/`、`PATCH /v1/admin/roles/{id}`；角色資料用 `useAsyncGuard` 做 latest-wins。
- 使用者搜尋共用 `useAdminUserSearch`，供授權對話框挑人。

## 3. 筆記審核

```mermaid
flowchart TB
    q["待審佇列<br/>GET /v1/admin/notes/pending"] --> d["openDetail(id)<br/>GET /v1/admin/notes/pending/:id（全文）"]
    d --> a["approve<br/>PATCH /notes/:id/approve → 「已核准公開」"]
    d --> r["reject（先 confirm：『系統不會記錄駁回原因』）<br/>PATCH /notes/:id/reject → 「已駁回申請」"]
    pub["已公開清單<br/>GET /v1/admin/notes/public"] --> t["takedown（先 confirm）<br/>PATCH /notes/:id/takedown"]
    a --> refresh["若該篇詳情視窗開著則關閉；重抓待審佇列"]
    r --> refresh
```

- `runReview` 統一核准／駁回：同一時間只允許一個審核動作（`isReviewing`），進行中再按提示「目前有審核操作進行中，請稍後再試」；`reviewingNoteId` 讓列表只在該列顯示 loading。
- **駁回不記錄原因**：確認框明講；前端沒有輸入駁回理由的欄位。
- 下架（`takedown`）的結果狀態（回到私人或駁回）前端看不出來，見待確認。使用者端如何顯示這些狀態見 [note 功能流程](./note.md) §1。

## 4. 檔案管理（素材庫）

```mermaid
flowchart TB
    f["useAdminFile（useBaseList，每頁 24 筆）"] --> ops{"操作"}
    ops --> up["上傳素材：validateMediaUpload<br/>POST /v1/admin/files/upload（timeout 0，影片可達 200 MB）"]
    ops --> cp["複製網址：resolveApiUrl 後寫入剪貼簿"]
    ops --> pu["修改用途 purpose<br/>PATCH /v1/admin/files/:id"]
    ops --> del["刪除：依 purpose 顯示不同確認文案"]
    ops --> pg["清除孤兒：DELETE /v1/admin/files/purge-orphans"]
    guard["任一操作進行中（purge／delete／upload／updatePurpose）<br/>→ warning「目前有檔案操作進行中，請稍後再試」"] -.-> ops
```

- 篩選：`bound_status`（`all`／已綁定／孤兒）、`media_type`、關鍵字。
- **孤兒**的畫面定義：`!is_bound && purpose !== 'library'`。素材庫檔案（`library`）不綁任何內容，系統無從得知網址被貼在哪裡，所以**不算孤兒**，刪除前的確認文案特別說明：「刪除後所有使用該網址的位置都會變成死連結，且無法復原」。
- 上傳逾時 `0` 的原因與對照見 [file 功能流程](./file.md)。

## 5. 食物／動作公開項目

`useAdminFood`／`useAdminExercise`：分頁列表（共用 `AdminCatalogListToolbar`）、`uploadImage`、`syncImages(id)`，都委派給共用的 `useAdminImageUpload`。上傳的通用部分（防重疊、檔案驗證、樂觀更新）交給 `useCatalogImageUpload` 且傳 `requireOnline: false`（後台不做離線擋下）；`syncImages` 是 admin 專屬：呼叫 `syncForkImages(id)`，把公開根項目的代表圖片**同步到私人 Fork**，成功提示「同步完成！已更新 N 個 Fork 的圖片」。上傳與同步共用同一個「操作進行中」狀態（提示「目前有圖片操作進行中，請稍後再試」）。

## 6. 圖片轉換風格與試跑

```mermaid
sequenceDiagram
    participant A as 管理員
    participant M as useAdminImageTransformModels
    participant S as useAdminImageTransformStyles
    participant T as useAdminImageTransformTrial
    participant BE as 後端

    A->>M: GET /v1/admin/image-transform/models（checkpoints／loras 清單）
    A->>S: 風格 CRUD（含 is_active、sort_order）；toggleActive 只送 is_active
    A->>T: 選圖＋調整生成參數
    T->>T: validateImageUpload、validateGenerationParams
    T->>BE: POST /v1/admin/image-transform/trials（multipart，保留原圖以便換參數連續比較）
    BE-->>T: trialJob（id）
    Note over T: 結果由 useImageTransformDetail 依 id 輪詢<br/>（image-transform feature 的輪詢機制）
    A->>S: 「存成新風格」：openCreate(lastTrialParams)
```

- 試跑的錯誤以後端訊息為準：400（檔案不在模型清單／pending 上限）、409（worker 未上線）。
- `copyParamsFromStyle(styleId)` 可從現有風格帶入參數。
- 試跑在使用者端顯示為「試跑」風格（`is_trial`，見 [image-transform 功能流程](./image-transform.md) §3）。

## 7. 測試信件

`POST /v1/admin/email/test-send`（`useAdminTestEmail`）：送測試信驗證 Resend 設定。送信是否成功的畫面行為未讀。

## 觀察

- admin 的 composable 幾乎都遵守 `useBaseList` + `useAsyncGuard` + `showComposableApiErrorToast`，只有少數操作（核准、停權、檔案刪除）自己加了「同一時間只允許一個操作」的 `is*InProgress` 守門，避免連點。
- 後台沒有任何離線或 PWA 特殊處理；`AdminLayout` 的導覽是寫死的 `ADMIN_NAV_ITEMS` 陣列，不像一般站走 `config/navigation/menuConfig.ts`，新增後台頁面要同時改 `routes.ts` 與這個陣列。
- admin 的「角色與權限」只有列表與 `PATCH`，前端沒有新增或刪除角色的 API。

## 待確認

- 各 View 與元件（`AdminUserView`、`AdminModuleView`、`AdminRoleView`、`AdminNoteReviewView`、`AdminFileView`）的畫面細節未讀。
- `takedown` 後筆記的狀態、測試信件的回饋畫面未讀。
- `AdminNotePublicList` 與 `AdminNoteReviewQueue` 在同一路由 `notes/pending` 下如何切換（分頁或並排）未讀。
- 角色 `PATCH` 可改哪些欄位（`UpdateRoleData`）未讀；`AdminLayout` 的手機版側欄行為只看到 `aria-label`。
- 模組申請的通知機制（使用者是否在管理員核准後收到通知）前端沒有看到。
