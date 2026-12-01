# Fatkai Frontend

個人健康、財務與生活管理平台 **Kai Studio** 的前端，以 Vue 3 + TypeScript 打造的 PWA：可以安裝到手機、離線記錄，恢復連線後自動同步。個人獨立開發，目前已經上線，也是我自己在用的工具。

- 線上網站：<https://fatkai.idv.tw>
- 後端 repo：[fatkai-backend](https://github.com/williamkai/fatkai-backend)（FastAPI + PostgreSQL + Redis）

| 首頁 | 體重趨勢分析 | 訓練成長分析 |
| --- | --- | --- |
| ![登入後首頁](public/images/guide/insights/overview/06-home-logged-in.png) | ![體重趨勢與熱量推估](public/images/guide/insights/weight-energy-analysis/05-analytics-weight.png) | ![訓練重量與容量趨勢](public/images/guide/insights/workout-progress/03-analytics-growth.png) |

## 專案亮點

- **離線優先的 PWA**：體態、飲食、健身與食物／動作資料庫可在裝置上保留 IndexedDB（Dexie）副本，優先讀寫本機；寫入以 `client_uuid` 保證冪等，恢復連線後先推送、再依游標拉取。記帳另有完全存在本機的 Local-Only 模式。
- **清楚的分層與 Feature 邊界**：View → composable → feature api → core/http，依功能切成獨立的 feature，並用自寫腳本檢查 feature 之間沒有循環依賴。
- **與後端契約同步的型別**：由後端 OpenAPI 規格產生 TypeScript 型別，後端欄位一變動，型別檢查就會直接報錯。
- **安全的 Cookie 驗證**：前端從不接觸 JWT 字串；token 過期時只送出一個 refresh 請求，其餘請求排隊等待後自動重試。
- **權限導向的路由守衛**：route meta 宣告角色與模組需求，守衛決策寫成純函式，導覽選單也共用同一套判斷。
- **完整的自動化測試**：約 5,200 個 Vitest 測試，statement 覆蓋率約 93%，CI 會強制檢查覆蓋率門檻。
- **明暗主題**：色彩集中在 design tokens，Element Plus 與原生元件同步切換。

原始碼在 `src/` 下。工程規範見 [`AGENTS.md`](AGENTS.md)，網域用語見 [`CONTEXT.md`](CONTEXT.md)，白話版功能總覽（繁體中文）見 [`docs/FEATURES.md`](docs/FEATURES.md)，個人學習筆記在 `docs/learning/` 下。

## 環境需求與快速開始

- Node.js `^20.19.0` 或 `>=22.12.0`
- npm

```sh
npm install
npm run dev
```

開發伺服器預設監聽 <http://localhost:3000>。`.env.development` 設定 `VITE_API_BASE_URL`，通常指向 <http://localhost:8000>。

## 技術棧

| 類別     | 技術                                             |
| -------- | ------------------------------------------------ |
| 框架     | Vue 3.5                                          |
| 建置工具 | Vite 7.3                                         |
| 語言     | TypeScript 5.9                                   |
| UI       | Element Plus 2.13                                |
| CSS      | Tailwind CSS 4.1（透過 Vite plugin）             |
| 狀態管理 | Pinia 及 pinia-plugin-persistedstate             |
| 路由     | Vue Router 4.6                                   |
| HTTP     | Axios 1.13                                       |
| 圖表     | ApexCharts 及 vue3-apexcharts                    |
| Markdown | Vditor                                           |
| 圖示     | unplugin-icons 搭配 Iconify Element Plus icon 集 |
| 自動匯入 | unplugin-auto-import 及 unplugin-vue-components  |

## 功能模組

需要模組權限的功能都要有啟用中的 `SystemModuleCode`；導航守衛（navigation guard）會擋下沒有權限的路由。

| Feature            | 存取權限                              | 負責範圍                                                                       |
| ------------------ | ------------------------------------- | ------------------------------------------------------------------------------ |
| `home`             | 公開                                  | 首頁、關於、公開筆記、使用引導                                                 |
| `auth`             | 公開                                  | 登入、登出、Turnstile                                                          |
| `onboarding`       | 已登入                                | 新使用者的個人資料與體態初始設定                                               |
| `user`             | 已登入                                | 個人資料、大頭貼、密碼、模組申請                                               |
| `food-library`     | `FOOD_LIB`                            | 公開食物 Wiki、根項目建立、個人 Fork                                           |
| `exercise-library` | `EXERCISE_LIB`                        | 公開動作 Wiki、根項目建立、個人 Fork                                           |
| `diet-log`         | `DIET_LOG`、`BODY_METRIC`、`FOOD_LIB` | 每日飲食紀錄、籃子、營養統計                                                   |
| `food-recommendation` | 抽屜需 `FOOD_RECOMMENDATION` 與 Diet Log 路由權限；Blocklist 只需前者 | 推薦搭配、Selection 確認記錄、個人預設與黑名單 |
| `workout-log`      | `WORKOUT_LOG`、`EXERCISE_LIB`         | 訓練場次、組數、歷史紀錄                                                       |
| `coaching`         | 學員端已登入；教練操作需 `FITNESS_COACHING` | 教練／學員關係、邀請、課表模板、每週課表、指定日期安排；線上限定 |
| `body-metric`      | `BODY_METRIC`                         | 體態紀錄、BMR、TDEE、熱量目標                                                  |
| `note`             | `NOTE`                                | Vditor 筆記、標籤、公開／私人可見度                                            |
| `file`             | `FILES`                               | 檔案上傳                                                                       |
| `finance`          | 網站需 `FINANCE`；PWA standalone 可免模組使用本機模式 | 帳戶、交易、預算、儲蓄目標、報表 |
| `analytics`        | 任一相關健康模組                      | 依模組彙整圖表與統計                                                           |
| `chat`             | 已登入（建立聊天室需 `CHAT`）         | 聊天室，有獨立路由                                                             |
| `date-invite`      | `DATE_INVITE`（訪客頁免登入）         | 約會邀請任務、地點庫、訪客回覆頁                                               |
| `image-transform`  | `IMAGE_TOON`                          | 上傳圖片建立非同步轉換任務、輪詢狀態、原圖／結果圖比較；線上限定，不接離線同步 |
| `life-calculator`  | 已登入                                | 人生計算器                                                                     |
| `notification`     | 已登入                                | 推播訂閱設定，內嵌在使用者設定頁，非獨立路由                                   |
| `admin`            | 管理員角色                            | 使用者、角色、模組權限、檔案管理（素材庫上傳／預覽／複製網址）                 |

## 架構與資料流

```text
View
  -> composable             # 狀態與流程控制
    -> feature api          # 只負責 HTTP
      -> core/http/request  # Axios、Cookie、refresh queue、錯誤處理
        -> backend REST API
```

```text
router.beforeEach
  -> mergeRouteMetaFromMatched()
  -> evaluateRouteAccess()
    -> 放行，或導頁並顯示單一則提示訊息
```

分層契約：

- `api/`：只負責 HTTP 呼叫；不含 `ElMessage` 或商業邏輯。
- `composables/`：狀態、流程、API 呼叫，以及非同步回饋訊息。
- `views/`：只負責頁面組裝。
- `components/`：props 進、events 出；不呼叫 API、不顯示非同步回饋訊息。
- `core/`：純基礎設施，不含商業語意；不得 import `stores/`、`features/`、`config/`（唯一例外：`core/http/request.ts` 只 import auth 的 `RefreshPayload` 型別）。
- `config/`：知道業務、但只放靜態資料與純函式的全站設定（無響應式狀態）。

## 目錄結構

```text
src/
├── assets/                # 全域 CSS 與靜態資源
│   ├── main.css           # 樣式入口，只負責 @import 順序（順序影響覆蓋關係）
│   └── styles/            # tokens（變數/z-index/調色盤）、base、app/、element-plus/、vendors/
├── components/
│   ├── Base/              # 共用展示型元件
│   ├── Layout/             # header 與版面 UI
│   └── ThemeToggle/
├── composables/           # 至少兩個 feature 共用的邏輯
├── config/                # 全站靜態設定：站點資訊、模組文案、導覽選單、輸入精度
├── core/
│   ├── http/              # Axios、錯誤處理、回應處理
│   ├── device/            # 連線狀態、PWA standalone 偵測（純瀏覽器 API）
│   ├── ui/                # 共用回饋訊息輔助函式
│   ├── utils/              # 純工具函式
│   └── types.ts
├── features/              # 產品功能邊界
├── layouts/               # MainLayout、AdminLayout、BlankLayout
├── offline/               # App 層離線子系統：mode／storage／sync／mirror
├── router/                # index.ts 路由組裝與 beforeEach；navigationGuard.ts 守衛決策純函式
├── seo/                   # App 層 SEO：依 route meta 同步標題與 meta 標籤
└── stores/                # 全站 store：auth、theme、離線相關偏好與伺服器可用狀態
```

每個 feature 通常會有這樣的結構：

```text
features/<name>/
├── api/                   # 只負責 HTTP
├── composables/           # 狀態與流程控制
├── components/            # feature 專屬 UI
├── views/                 # 頁面組裝
├── types/                 # request／response DTO
├── stores/                # （選用）只有這個 feature 用的 Pinia store
└── routes.ts              # 由 router/index.ts 匯入
```

`analytics` 是刻意記錄下來的例外：只有一條路由跟一個 `AnalyticsView`，元件依 `workout/`、`diet/`、`insights/`、`weight-trend/`、`shared/` 分組。新功能請從 `docs/templates/feature/` 開始，該目錄在 `src/features/` 之外，Vite 才不會去掃描範本裡的符號。

## 明暗主題

`useThemeStore` 統一切換 `<html>` 的 `light`／`dark` class。色值集中在 `src/assets/styles/tokens.css`；`styles/element-plus/theme.css` 將語意變數對應到 Element Plus，原生 Dialog／Drawer／表單也會跟著切換。套件的深色基底先載入，再套用本站變數。

- 頁面／卡片用 `--bg-page`／`--bg-card`；對話框與浮層用 `--bg-overlay`；次層背景用 `--bg-muted`／`--bg-input-muted`。
- 一般文字用 `--text-primary`，說明文字用 `--text-secondary`，placeholder 用 `--text-hint`；邊框用 `--border-color`／`--border-overlay`，停用文字用 `--text-disabled`。
- Vue 可直接用 Tailwind 語意 class，例如 `bg-(--bg-overlay) text-(--text-primary) border-(--border-overlay)`；CSS 使用 `var(...)`。新增一般中性色請沿用這些設定，避免每個元件另寫一套亮暗色。
- 表單使用 `BaseFormDialog`；直接使用 `ElDialog` 的唯讀／自訂視窗套 `app-custom-dialog` 共用外觀。品牌、狀態與圖表色保留用途差異。

變更共用主題後，需在亮暗模式、桌機與手機寬度檢查 Dialog 內文、Drawer 標題、原生與 Element Plus 輸入框、focus／hover／disabled、Teleport 下拉選單；jsdom 行為測試不會驗證實際 CSS 對比。

## 核心基礎設施

`src/core/` 只放基礎設施：

| 路徑                                | 負責範圍                                                                                                                     |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `core/http/request.ts`              | Axios 單例、`withCredentials`、`AUTH_TOKEN_EXPIRED` refresh queue 與重試、委派錯誤處理                                       |
| `core/http/handlingErrors.ts`       | 把 Axios 錯誤轉成 `ElMessage` / `ElMessageBox`；管理 `SILENT_CODES`                                                          |
| `core/http/errors.ts`               | 前端 `AppError` 契約                                                                                                         |
| `core/types.ts`                     | 共用型別：API 回應包、分頁、`UserRole`、`SystemModuleCode`、`ModuleAccessStatus`（`RouteMeta` 擴充宣告在 `router/index.ts`） |
| `core/device/useOnlineStatus.ts`    | 響應式的 `navigator.onLine` 包裝                                                                                             |
| `core/device/useMediaQuery.ts`      | 響應式 media query 監聽（PWA 偵測、日期選擇器版面、Header 觸控判斷共用）                                                     |
| `core/device/useIsPwaStandalone.ts` | PWA standalone 偵測（`isPwaStandaloneNow` 供 router 與錯誤處理同步判斷）                                                     |
| `core/utils/date.ts`                | 日期時間工具函式                                                                                                             |
| `core/utils/url.ts`                 | `API_BASE_URL`、API 相對路徑轉絕對網址、WebSocket URL                                                                        |
| `core/utils/numeric.ts`             | 對齊後端的四捨五入 `roundHalfUp`                                                                                             |
| `core/utils/paginatedFetch.ts`      | 連續抓取分頁 API 直到齊全或達上限                                                                                            |
| `core/utils/imageUpload.ts`         | 圖片／影片上傳前置驗證（對齊後端大小與 MIME 限制）                                                                           |
| `core/utils/iconDisplay.ts`         | 判斷字串該不該當圖片渲染                                                                                                     |
| `core/ui/messageBoxDefaults.ts`     | 共用對話框預設值                                                                                                             |
| `core/ui/appErrorFeedback.ts`       | 只在全域沒處理過的錯誤上，補一則 composable 層級的提示訊息                                                                   |
| `core/ui/confirmDelete.ts`          | 刪除確認、API 呼叫、單一回饋訊息負責人                                                                                       |

基礎設施一律透過 `@/core/...` 匯入。

## 全站設定

`src/config/` 放「認識這個 App 的業務，但只是靜態資料＋純函式」的東西；有 `ref`／`computed`／生命週期的邏輯放 `composables/`，只有單一 feature 使用的常數放該 feature 的 `constants/`。

| 路徑                              | 負責範圍                                                                                           |
| --------------------------------- | -------------------------------------------------------------------------------------------------- |
| `config/site.ts`                  | 聯絡方式、站點域名、SEO 站名與預設文案、GitHub 圖檔路徑                                            |
| `config/modules.ts`               | `ROLE_NAME_MAP`、`MODULE_NAME_MAP`、`MODULE_PAGE_DEPENDENCY_HINTS`                                 |
| `config/inputPrecision.ts`        | 跨 feature 的數值輸入精度（`NUTRITION_INPUT` 等）                                                  |
| `config/navigation/menuConfig.ts` | 導覽選單單一事實來源（registry＋各介面分群）；項目權限不在此定義，由 `useMenuGroups` 讀 route meta |
| `config/navigation/types.ts`      | `MenuItem`／`MenuLeafItem`／`MenuGroupItem`                                                        |

## 離線子系統

`src/offline/` 是 App 層的離線／同步子系統，可依賴 `stores/`；對 feature 只允許 type-only import（各 feature 透過 `offline/registerSync.ts` 反向註冊）。

| 路徑               | 負責範圍                                                                                                               |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `offline/mode/`    | 判斷該走線上或本機：`useModuleSyncMode`（三態）、`useLocalMirrorPreference`                                            |
| `offline/storage/` | Dexie 單例 `db.ts`、`localId`、`profileSnapshotCache`、換使用者時的 `localMirrorOwnership`                             |
| `offline/sync/`    | `syncOrchestrator`（先 push 後 pull）、`useAppBootstrapSync`、`pullSyncCursor`、`syncStatusApi`                        |
| `offline/mirror/`  | 各 feature 共用的 mirror 樣板工廠：`createMirrorTableHelpers`、`createCatalogOfflineStack`、`useMirrorSyncPwaGated` 等 |

## 離線／本機優先架構

本專案是可安裝的 PWA（`vite-plugin-pwa`，manifest 名稱為 "Kai Studio"）。每個 Cloud-Synced 模組都能在裝置上保留一份 Dexie（「Local Mirror」）資料副本，優先讀寫本機、恢復連線後再跟伺服器對齊。

```text
useModuleSyncMode(moduleCode)         # 每模組三態：local_only_forced | local_only_by_choice | synced
  -> hasModulePermission (auth store) ∩ isSyncEnabled (syncSettings store)
  -> shouldReadLocalMirror
    -> false  : 走一般的 composable -> api -> request 呼叫鏈
    -> true   : 走該 feature 自己的 offline/{mirrorRepository,pullSync,pushQueue}.ts 讀寫 IndexedDB
```

- `useLocalMirrorPreference` 依 `useIsPwaStandalone` 加上 `'auto' | 'local' | 'cloud'` 的手動覆寫值，決定裝置層級的 `shouldUseLocalMirror`（目前透過新手引導 UI 實際能設到的只有 `'auto'`）；非 PWA 的一般瀏覽器分頁一律回退成連線優先。
- `useSyncSettingsStore` 保存每個模組各自的同步開關；`SyncSettingsForm.vue` 是唯一涵蓋所有模組的設定介面。
- 各 feature 自己的 `offline/` 資料夾（參考實作見 `src/features/body-metric/offline/`，設計見 `docs/local-mirror-sync-design.md`）各自擁有：`types.ts`（mirror 資料列形狀）、`mirrorRepository.ts`（Dexie CRUD）、`pullSync.ts`（依游標追趕 `GET .../sync`）、`pushQueue.ts`（把本機未同步的資料列送上伺服器，用 `client_uuid` 保證冪等）。
- 已經接上畫面（本機優先讀取，寫入時離線也能優雅降級）：體態紀錄、飲食紀錄、健身紀錄、食物資料庫、動作資料庫。
- 財務記帳用的是完全不同的 **Local-Only** 模式，而不是 Local Mirror：`local_only_forced`（沒有模組權限——多數帳號的預設狀態；`finance/routes.ts` 仍保留 `requiredModule: FINANCE`，但搭配 `allowPwaLocalOnlyFallback: true`，已安裝 PWA 的裝置靠 `auth.isPwaStandalone` 豁免放行，一般瀏覽器分頁則沒有這個豁免、仍會被擋下）、`local_only_by_choice`（有權限但同步開關關閉）、`synced`（跟離線工作展開前的線上行為完全相同）。切到 `synced` 這個動作本身只會觸發一次單向的本機→伺服器回填推送，不含下載；PWA standalone 裝置在 `synced` 狀態下，`checkAndSyncAllModules()`（App 啟動／斷線恢復）之後仍會對五個子資源做游標分頁 pull-sync，讓本機鏡像跟著伺服器異動更新。完整範圍與已知限制見 `docs/offline-sync-status.md`。
- 筆記模組沒有離線功能。

## 驗證與 HTTP

| 機制      | 契約                                                                                                                                                                                     |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cookie    | 後端發出 HttpOnly 的 `access_token` 與 `refresh_token`；前端從不讀取或儲存 JWT 字串                                                                                                      |
| Axios     | `withCredentials: true`；絕不手動注入 Authorization header                                                                                                                               |
| Refresh   | 收到 `AUTH_TOKEN_EXPIRED` 時，由獨立的 `authTransport` 呼叫 `/v1/auth/refresh`；同一時間只有一個 refresh 請求，其餘排隊等待，完成後用回傳的 `UserInfo` 取代 Pinia User，再重試原本的請求 |
| Logout    | 先呼叫 `authAPI.logout()`，再清空 store 並導頁                                                                                                                                           |
| 持久化    | 只持久化 User 物件；`refreshSuccess` 是取代而不是合併 session                                                                                                                            |
| Turnstile | 登入頁使用 Cloudflare Turnstile；`window.turnstile` 型別定義在 `features/auth/types`                                                                                                     |

## 路由與狀態管理

Route meta 欄位：

| 欄位                 | 意義                                           |
| -------------------- | ---------------------------------------------- |
| `requiresAuth`       | 僅限已登入                                     |
| `requiresGuest`      | 僅限未登入                                     |
| `allowedRoles`       | 角色白名單                                     |
| `requiredModule`     | 需要一個特定模組                               |
| `requiredModulesAny` | 至少符合其中一個模組                           |
| `requiredModulesAll` | 需要列出的所有模組                             |
| `skipGenderGate`     | 跳過個人資料完整性檢查，但仍保留繼承的驗證邏輯 |

MainLayout 負責一般功能路由；AdminLayout 負責後台路由；onboarding 路由獨立於兩者之外。每個新的 `routes.ts` 都必須匯入並展開進 `router/index.ts` 正確的 Layout 底下。

守衛決策在 `router/navigationGuard.ts`（不觸發 UI 的純函式）：`evaluateRouteAccess` 依序檢查登入、性別／同步偏好新手引導、角色與模組；其中模組判斷 `hasRequiredModules` 也供導覽選單（`composables/useMenuGroups.ts`）決定項目可見性。`router/index.ts` 的 `beforeEach` 只負責合併 meta、顯示提示與導頁。

頁面標題與 SEO meta 由 `src/seo/useRouteSeoSync`（`App.vue` 掛一次）依 `meta.title`／`meta.description` 同步；站名、網域與預設文案取自 `config/site.ts`。

| Store                           | 負責範圍                                                            |
| ------------------------------- | ------------------------------------------------------------------- |
| `useAuthStore`                  | 使用者 session、角色、模組、登入狀態、`hasModule`、session 相關動作 |
| `useThemeStore`                 | 持久化的亮／暗主題偏好                                              |
| `useServerAvailabilityStore`    | 全站共用的「API 目前連不連得上」訊號（不持久化）                    |
| `useSyncSettingsStore`          | 各模組離線同步開關（裝置端偏好）                                    |
| `useLocalMirrorPreferenceStore` | 本地鏡像儲存偏好與同步偏好精靈完成狀態                              |

只有單一 feature 使用的 store 放在該 feature 的 `stores/`，例如筆記字級的 `features/note/stores/noteReader.ts`。

## 共用 Base 元件

`unplugin-vue-components` 依檔名自動註冊 Base 元件，template tag 必須完全對應：

| 元件                     | 用途                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `BasePageHeader`         | 頁面標題                                                                                                                       |
| `BaseLogo`               | 品牌 Logo                                                                                                                      |
| `BaseCard`               | 共用卡片外殼                                                                                                                   |
| `BaseCardActions`        | 卡片編輯／刪除動作                                                                                                             |
| `BaseListItem`           | 列表項目外殼                                                                                                                   |
| `BaseListActions`        | 列表項目動作                                                                                                                   |
| `BaseListToolbar`        | 搜尋與新增工具列                                                                                                               |
| `BaseFormDialog`         | 表單對話框外殼                                                                                                                 |
| `BasePagination`         | `useBaseList` 的分頁元件                                                                                                       |
| `BaseLoading`            | 載入中狀態                                                                                                                     |
| `BaseEmptyState`         | 空狀態畫面                                                                                                                     |
| `BaseLoadError`          | 列表載入失敗畫面（含重新載入）                                                                                                |
| `BaseTocList`            | 目錄列表                                                                                                                       |
| `BaseChart`              | 折線圖與長條圖（配色見同目錄 `chartTheme.ts`）                                                                                 |
| `BaseDonutChart`         | 甜甜圈圖；數值單位由呼叫端的 `value-formatter` 決定                                                                            |
| `BaseDateRangePicker`    | 起訖日期選擇器（自動夾齊反向區間）；`bordered=false` 可嵌入既有外框                                                            |
| `BaseImagePickField`     | 表單內的選圖欄位（預覽＋移除），v-model 綁 `File \| null`，選檔 emit `select` 由表單驗證；食物／動作新增表單用來一併附代表圖片 |
| `BaseImageUploadTrigger` | 目錄卡片／列表的代表圖片選檔入口（`card`／`thumb`／`action`），只 emit `select`，上傳由 composable 處理                        |

舊的短別名如 `PageHeader`、`AppLogo`、`ListActions`、`CardActions`、`AppTocList` 已失效，不可再使用。

## 共用 Composables

| Composable                         | 用途                                                                                                           |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `useBaseList`                      | 分頁抓取、搜尋、最新結果保護、刪除確認、錯誤回饋                                                               |
| `useAppToc`                        | 目錄捲動與當前區塊追蹤                                                                                         |
| `useResponsiveDatePickerPlacement` | 跨 feature 的響應式日期選擇器定位                                                                              |
| `useDebouncedCallback`             | 含卸載清理的 debounce 排程                                                                                     |
| `useCatalogLibraryPage`            | 食物庫／動作庫管理頁的本機優先分流（scope、排序分頁、本機刪除、編輯／上傳分流），feature 以設定物件帶入差異    |
| `useCatalogCreateImageAttach`      | 新增食物／動作時一併附代表圖片：判斷能否附圖，建立成功後上傳到公開根項目；管理頁與飲食／健身紀錄的自訂新增共用 |
| `useCatalogCanDelete`              | 目錄卡片／列表的刪除權限：離線 `localDeletable` 優先，否則管理員或建立者                                       |

只有在兩個不同的 feature 都要用到時，才把程式碼搬來這裡。

## Vite 自動匯入

`vite.config.ts` 自動匯入以下項目：

- Vue Composition API、Vue Router 輔助函式、Pinia 輔助函式、`ElMessage`、`ElMessageBox`。
- `src/composables/**`、`src/features/**/composables`、`src/stores/**` 底下的具名匯出。
- `src/components`、各 feature 元件資料夾、layouts 底下的元件。
- 已安裝的 Element Plus Iconify 圖示集裡的 `<i-ep-*>` 圖示；離線 CI 環境已停用 `autoInstall`。

型別、`@/core/*`、feature API、feature 型別，以及設定目錄以外的檔案，仍須手動匯入。Vite 會產生 `src/auto-imports.d.ts` 與 `src/components.d.ts`。

## 指令與環境變數

| 指令                              | 用途                                                            |
| --------------------------------- | --------------------------------------------------------------- |
| `npm run dev`                     | 帶 HMR 的開發伺服器，port 3000                                  |
| `npm run type-check`              | `vue-tsc --build`，與 `build` 使用相同的型別檢查                |
| `npm test`                        | Vitest watch 模式                                               |
| `npm run test:run`                | 跑一次全部 Vitest 測試                                          |
| `npm run test:coverage`           | 跑全部測試並套用 `src/` 完整 V8 coverage 門檻                   |
| `npm run lint`                    | ESLint 並自動修正                                               |
| `npm exec -- eslint .`            | 不落地檔案的 ESLint 檢查                                        |
| `npm run format`                  | 對 `src/` 跑 Prettier                                           |
| `npm run build`                   | 型別檢查加正式建置                                              |
| `npm run build-only`              | 不跑型別檢查的 Vite build                                       |
| `npm run preview`                 | 預覽 `dist/`                                                    |
| `npm run gen:api-types -- <spec>` | 由後端 OpenAPI 規格產生 `src/core/types/generated/openapi.d.ts` |

### 由後端 OpenAPI 產生型別

型別只在開發期使用（`import type`），不會進入打包結果。後端改了 API 欄位後：

```sh
# 後端 repo：離線匯出規格（不需啟動伺服器或資料庫）
make openapi-export out=/tmp/openapi.json
# 前端 repo：產生型別並提交 openapi.d.ts
npm run gen:api-types -- /tmp/openapi.json
npm run type-check   # 欄位不一致會在這裡直接報錯
```

目前六個 Feature 的部分型別採用產生型別：Body Metric 的回應／同步資料與 ActivityLevel、Analytics 的 Weight Trend、Coaching 的多數回應與課表請求、Food Recommendation 的請求／回應與 Blocklist、User 的推薦偏好，以及 Workout Log 的 Coaching draft。其餘仍有手寫 DTO 與查詢參數，沿實際修改逐步遷移；生成檔需在後端契約變更後重新產生，型別檢查才會檢查更新後的契約。

完整測試分層、coverage 契約、已保護工作流與優先缺口請見 [`docs/testing.md`](docs/testing.md)。

| 變數                      | 契約                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`       | 本機開發時可選的 fallback（`http://localhost:8000`）；正式建置時為必填，同源 proxy 情境請明確設成空字串 |
| `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key                                                                           |
| `VITE_SHOP_ENABLED`       | `'true'` 啟用 Shop、`'false'` 停用；未設定時開發環境啟用、正式建置停用（隱藏入口且不註冊公開 Shop 路由） |
| `VITE_APP_VERSION`        | 從 `package.json` 注入；不要手動設定                                                                    |

型別定義在 `src/vite-env.d.ts`。

## 部署與 CI

- 正式站部署在 Cloudflare Pages，`main` 前進時自動建置並發布。
- GitHub Actions CI 會執行 `npm run build`（含型別檢查）、`npx eslint .`、`npm run lint:cycles` 與 `npm run test:coverage`。
- 正式環境的 `VITE_API_BASE_URL` 沒設定時，build 會直接快速失敗。

## 變更影響對照表

| 變更項目                        | 也要一併確認                                                                        |
| ------------------------------- | ----------------------------------------------------------------------------------- |
| `AutoImport.dirs`               | 新的 composable／store 路徑；`AGENTS.md`                                            |
| `Components.dirs`               | 元件解析與 Base 檔名                                                                |
| 圖示集                          | Template 前綴與已安裝的 `@iconify-json/*`                                           |
| `SystemModuleCode`              | Route meta、導覽選單、`hasModule`、後端對應代碼、依賴提示                           |
| Navigation guard                | `router/index.ts` 的提示訊息與導頁行為；`hasRequiredModules` 同時影響導覽選單可見性 |
| 模組依賴提示                    | 使用者的模組方塊與首頁引導                                                          |
| HTTP refresh／Cookie 相關程式碼 | 登入、登出、逾期處理、後端 Cookie 名稱與錯誤代碼                                    |
| Auth store                      | Header 狀態、路由守衛、模組檢查、登出 API 呼叫順序                                  |
| Route 子路由順序                | pattern 重疊時的優先權                                                              |
| Feature 的 `routes.ts`          | 是否已匯入並展開進正確的 Layout                                                     |
| Analytics 子領域                | 對應的元件資料夾、Tab、模組可見度                                                   |
| `index.html` metadata           | 產品品牌與部署網域                                                                  |
| TypeScript paths                | Vite alias 是否仍一致                                                               |
| 後端 API 欄位或列舉異動         | 重新產生 `openapi.d.ts` 並跑 `npm run type-check`                                   |
| `package.json` 版本號           | Vite 會自動注入 `VITE_APP_VERSION`，不用再手動改一次                                |

## IDE

建議使用 VS Code 搭配 Vue (Official) / Volar，並停用 Vetur。Chromium 或 Firefox 建議安裝 Vue.js devtools。

## License

[MIT](LICENSE)
