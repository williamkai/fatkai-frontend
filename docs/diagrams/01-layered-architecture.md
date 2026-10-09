# 第 1 層：程式分層與依賴規則

來源檔案：`AGENTS.md`、`README.md`、`src/router/index.ts`、`src/router/navigationGuard.ts`、`src/composables/useBaseList.ts`、`src/core/ui/confirmDelete.ts`、`src/core/ui/appErrorFeedback.ts`、`src/core/http/request.ts`、`src/core/http/handlingErrors.ts`、`src/stores/auth.ts`、`src/offline/sync/syncOrchestrator.ts`、`src/offline/storage/db.ts`、`vite.config.ts`（標頭註解）。實際 import 數量見[第 3 層](./dependencies/README.md)。

## 1. 請求與資料流

一次使用者操作從畫面到後端再回來的路徑。

```mermaid
flowchart TB
    subgraph ui["畫面層"]
        view["views/<br/>頁面組裝，不含商業邏輯"]
        comp["components/<br/>props 進、events 出"]
    end
    subgraph logic["邏輯層"]
        comp_fn["composables/<br/>狀態、流程、非同步回饋訊息"]
        store["stores/（Pinia）<br/>auth、theme、同步偏好、伺服器可用性"]
    end
    subgraph io["傳輸層"]
        api["feature api/<br/>只做 HTTP，回傳 ApiResponse&lt;T&gt;"]
        req["core/http/request.ts<br/>Axios、Cookie、換證佇列"]
        err["core/http/handlingErrors.ts<br/>全域錯誤 → ElMessage／對話框"]
    end
    backend["後端 REST API"]

    view --> comp_fn
    view --> comp
    comp -. "emit" .-> view
    comp_fn --> api
    comp_fn --> store
    api --> req
    req --> backend
    req --> err
    err -. "AppError.handled" .-> comp_fn
```

- `api/` 不得含 `ElMessage` 或商業邏輯；`views/`、`components/` 不得直接呼叫 `request` 或 `api.*`（`AGENTS.md` Always Forbidden）。
- 錯誤只顯示一次：`request.ts` 經 `handleError` 顯示全域提示並把 `AppError.handled` 標成 `true`；composable 的 catch 用 `showComposableApiErrorToast`，只在 `handled` 為 `false` 時補一則。
- `components/` 不顯示非同步回饋訊息，唯一例外是表單元件在 emit 前、純前端同步驗證的 `ElMessage.warning`（known-design §4）。

## 2. 目錄分層與允許的依賴方向

箭頭代表規則允許或實際存在的 import（含靠自動匯入、沒有 import 語句的 `layouts → components`）。禁止的方向由[第 3 層](./dependencies/README.md)的規則檢查把關。

```mermaid
flowchart TB
    root["main.ts／App.vue"]
    router["router/<br/>路由組裝 + 守衛決策"]
    layouts["layouts/"]
    seo["seo/"]
    feats["features/&lt;name&gt;/"]
    shared_comp["components/<br/>Base、Layout、ThemeToggle"]
    shared_fn["composables/<br/>2+ 個 feature 共用"]
    stores["stores/<br/>全站 store"]
    offline["offline/<br/>mode／storage／sync／mirror"]
    config["config/<br/>靜態設定 + 純函式"]
    core["core/<br/>http、device、ui、utils、types"]

    root --> router
    root --> offline
    root --> seo
    router --> layouts
    router --> feats
    router --> stores
    layouts --> shared_comp
    feats --> shared_comp
    feats --> shared_fn
    feats --> stores
    feats --> offline
    feats --> config
    feats --> core
    shared_comp --> shared_fn
    shared_fn --> stores
    shared_fn --> offline
    stores -. "實際出現：auth store → 使用者偏好 composable" .-> feats
    stores --> config
    offline --> stores
    offline --> core
    offline -. "只允許 type-only" .-> feats
    config --> core
    core -. "唯一例外：<br/>request.ts 的 type-only RefreshPayload" .-> feats
```

| 層                     | 規則                                                                                                                                                                | 出處                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `core/`                | 純基礎設施，不得 import `stores/`、`features/`、`config/`；app-wide 領域 enum（`UserRole`、`SystemModuleCode`、`ModuleAccessStatus`）是刻意例外（known-design §30） | `AGENTS.md`                        |
| `config/`              | 認識業務但只放靜態資料與純函式；有 `ref`／生命週期的邏輯放 `composables/`                                                                                           | `AGENTS.md`                        |
| `offline/`             | 可依賴 `stores/`；對 `features/` 只允許 type-only import，feature 透過自己的 `offline/registerSync.ts` 反向註冊                                                     | `AGENTS.md`、`syncOrchestrator.ts` |
| `composables/`（全站） | 至少兩個**不同** feature 用到才能放進來                                                                                                                             | `AGENTS.md`                        |
| `components/Base/`     | 至少兩個不同 feature 的 template 用到才能放；`Base*` 的 props 只控外觀，業務內容走 `<slot />`                                                                       | `AGENTS.md`                        |
| `router/`              | `index.ts` 做路由組裝與 `beforeEach`；`navigationGuard.ts` 是不觸發 UI 的純函式                                                                                     | `AGENTS.md`、`router/index.ts`     |

## 3. feature 內部結構

每個 feature 都長成這樣（`docs/templates/feature/` 為範本）。

```mermaid
flowchart LR
    routes["routes.ts<br/>路由 + meta"] --> views["views/&lt;Feature&gt;View.vue"]
    views --> components["components/"]
    views --> composables["composables/use&lt;Feature&gt;.ts"]
    components -. "emit" .-> views
    composables --> api["api/index.ts<br/>&lt;feature&gt;API"]
    composables --> stores["stores/<br/>（選用，僅此 feature 用）"]
    composables --> offline["offline/<br/>（選用）mirrorRepository／pullSync／pushQueue／registerSync"]
    api --> types["types/index.ts"]
    composables --> types
    components --> types
```

- `analytics` 是刻意記錄的例外：只有一條路由與一個 `AnalyticsView`，元件依 `workout/`、`diet/`、`insights/`、`shared/` 分組（`README.md`）。
- `file` 只有 `api/`，沒有路由與畫面；`notification` 沒有獨立路由，內嵌在使用者設定頁（`src/features/` 目錄與 `README.md`）。
- 新增 composable 或元件一律先寫在 `features/<name>/`，等第二個**不同** feature 實際需要再往上搬，不預先抽取。

## 4. 列表頁的標準流程

所有列表頁都應走 `useBaseList`，不得在別處重寫抓取、分頁、刪除邏輯。

```mermaid
sequenceDiagram
    participant V as View／Component
    participant C as useXList（feature composable）
    participant B as useBaseList
    participant A as xItemAPI
    participant R as request.ts
    participant FB as 回饋（ElMessage）

    V->>C: 掛載（onMounted 在 composable 內）
    C->>B: fetchData()
    B->>A: list(queryParams)
    A->>R: GET /v1/x/
    R-->>B: ApiResponse（分頁 items／total）
    B-->>V: list、total、isLoading
    V->>B: changePage(p)／handleSearch()
    Note over B: fetchGen：快速換頁時丟棄過期回應
    V->>B: handleDelete(id)
    B->>FB: ElMessageBox.confirm
    B->>A: delete(id)
    B->>FB: 成功 toast
    B->>B: afterSuccess → fetchData()
    Note over B,FB: 失敗：showComposableApiErrorToast<br/>（handled 為 false 才補 toast）
```

## 5. 自動匯入

`vite.config.ts` 自動匯入下列項目，因此很多符號沒有 import 語句，[第 3 層](./dependencies/README.md)的依賴圖看不到它們：

| 自動匯入 | 範圍                                                                                  |
| -------- | ------------------------------------------------------------------------------------- |
| API      | Vue Composition API、Vue Router 輔助函式、Pinia 輔助函式、`ElMessage`、`ElMessageBox` |
| 具名匯出 | `src/composables/**`、`src/features/**/composables`、`src/stores/**`                  |
| 元件     | `src/components`、各 feature 元件資料夾、`layouts`                                    |
| 圖示     | `<i-ep-*>`（Element Plus Iconify 圖示集）                                             |

型別、`@/core/*`、feature `api`、feature `types`，以及上述目錄以外的檔案仍須手動 import。

## 觀察

- `README.md` 的 `layouts/` 說明列出 `MainLayout`、`AdminLayout`、`BlankLayout`，但目錄內還有 `AuthLayout.vue`，登入／註冊／驗證／Google callback 路由都用它（`features/auth/routes.ts`）。
- `features/file` 只有 `api/`，沒有 `routes.ts`；後台的檔案管理頁在 `features/admin`。
- 「避免重複 `ElMessage`」靠 `AppError.handled` 旗標串起 `request.ts`、`handlingErrors.ts` 與 `appErrorFeedback.ts`，是這個專案分層裡最不顯眼、但改動 `request.ts` 時最容易破壞的契約（`request.ts` 屬 Protected Core Files）。

- `stores/auth.ts` import 了 `features/user/composables/userPreferencesSession`（`logout` 時呼叫 `clearPreferencesSession()`），是全站 store 往 feature 的依賴。專案規則沒有禁止，但它是第 3 層分層圖裡唯一一條 `stores → feature composables` 的邊。

## 待確認

- `docs/templates/feature/` 只確認有 `api`、`components`、`composables`、`routes.ts`、`types`、`views`，內容未讀；第 3 節的 feature 結構依 `AGENTS.md` 與 `README.md` 描述繪製。
- 各 feature 的 `offline/` 內檔名（`mirrorRepository`、`pullSync`、`pushQueue`、`registerSync`）來自 `README.md` 與 `syncOrchestrator.ts` 註解，未逐個 feature 核對。
- `features/analytics/offline/` 存在，但 `README.md` 的離線模組清單沒有 analytics，兩者關係未讀。
