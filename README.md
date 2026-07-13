# williamkai-vue-frontend

個人健康與生活追蹤的 **Vue 3 SPA**。使用者透過各功能模組記錄飲食、健身、身體數據、財務與筆記，並在儀表板上查看分析摘要。

**技術核心**：Vue 3 + Vite + TypeScript、Element Plus、Pinia、Tailwind CSS v4、HttpOnly Cookie 認證。

應用程式原始碼位於 `src/`。詳細開發規範見 **[`.cursor/rules/`](.cursor/rules/)**（入口：`general-instructions.mdc`）；領域詞彙定義見 **[`CONTEXT.md`](CONTEXT.md)**。個人學習筆記見 **[`docs/learning/00-如何使用這套筆記.md`](docs/learning/00-如何使用這套筆記.md)**。

---

## 目錄

- [環境需求](#環境需求)
- [快速開始](#快速開始)
- [技術棧](#技術棧)
- [功能模組總覽](#功能模組總覽)
- [架構與資料流](#架構與資料流)
- [目錄結構](#目錄結構)
- [Core 基建層](#core-基建層)
- [認證與 HTTP](#認證與-http)
- [路由與守衛](#路由與守衛)
- [Pinia 全域狀態](#pinia-全域狀態)
- [共用元件（Base）](#共用元件base)
- [共用 Composables](#共用-composables)
- [Vite 自動載入](#vite-自動載入)
- [設計風格](#設計風格)
- [常用指令](#常用指令)
- [環境變數](#環境變數)
- [部署前檢查](#部署前檢查)
- [變更對照表](#變更對照表)
- [IDE 推薦](#ide-推薦)

---

## 環境需求

- **Node.js**：`^20.19.0` 或 `>=22.12.0`（見 `package.json` → `engines`）
- **npm**

---

## 快速開始

```sh
npm install
npm run dev
```

本機開發伺服器預設跑在 `http://localhost:3000`（`host: 0.0.0.0`）。API 位址由 `.env.development` 的 `VITE_API_BASE_URL` 設定，預設指向 `http://localhost:8000`。

---

## 技術棧

| 類別 | 套件 | 版本 |
|------|------|------|
| 框架 | Vue | ^3.5 |
| 建置工具 | Vite | ^7.3 |
| 語言 | TypeScript | ~5.9 |
| UI 元件庫 | Element Plus | ^2.13 |
| CSS 框架 | Tailwind CSS | ^4.1（Vite 外掛整合） |
| 狀態管理 | Pinia + pinia-plugin-persistedstate | ^3.0 |
| 路由 | Vue Router | ^4.6 |
| HTTP | Axios | ^1.13 |
| 圖表 | ApexCharts / vue3-apexcharts | ^5.10 |
| Markdown 編輯器 | Vditor | ^3.11 |
| 圖示 | unplugin-icons（Iconify ep 系列） | — |
| 自動 import | unplugin-auto-import + unplugin-vue-components | — |

---

## 功能模組總覽

> 以 `SystemModuleCode` 區分的功能需申請開通（`active`）才可存取；未開通路由由路由守衛攔截。

| Feature 目錄 | 功能名稱 | 模組代碼 | 說明 |
|---|---|---|---|
| `home` | 首頁 / 關於 / 新手指南 | 無（公開） | 首頁、About、公開文章列表與詳情、各功能新手指南 |
| `auth` | 認證 | 無（公開） | 登入、登出、Cloudflare Turnstile 人機驗證 |
| `onboarding` | 初次設定 | 無（需登入） | 新用戶性別與基本資料填寫，完成後才能使用各模組 |
| `user` | 個人資料 | 無（需登入） | 查看／編輯個人資訊、頭像、更改密碼 |
| `food-library` | 食物庫 | `FOOD_LIB` | 瀏覽與協作公開食物（Wiki）；手動新增為公開 root；Diet 引用時自動 fork 私人副本 |
| `exercise-library` | 動作庫 | `EXERCISE_LIB` | 瀏覽與協作公開動作（Wiki）；手動新增為公開 root；Workout 引用時自動 fork 私人副本 |
| `diet-log` | 飲食日誌 | `DIET_LOG`（進頁另需 `BODY_METRIC`、`FOOD_LIB`） | 以日為單位記錄飲食攝取；Basket 批次選取 Food Item 後送出；每日總熱量與營養素匯總 |
| `workout-log` | 訓練日誌 | `WORKOUT_LOG`（進頁另需 `EXERCISE_LIB`） | 記錄單次訓練使用的 Exercise；週／月／自訂區間查歷史 |
| `body-metric` | 身體數據 | `BODY_METRIC` | 體重、身高、體脂率記錄；後端推算 BMR / TDEE / 目標卡路里 |
| `note` | 筆記 | `NOTE` | Markdown 筆記（Vditor 編輯器）；標籤、`private`/`public` 可見性；公開文章可在首頁瀏覽 |
| `file` | 檔案 | `FILES` | 個人檔案上傳與管理 |
| `finance` | 財務 | `FINANCE` | 收支記錄 |
| `analytics` | 分析儀表板 | 任一（飲食／健身／身體數據） | 聚合多模組資料的圖表儀表板；依已開通模組顯示對應 Tab |
| `admin` | 後台管理 | 無（限 `admin` 角色） | 用戶管理、角色管理、模組申請審核、檔案管理 |

---

## 架構與資料流

```
index.html
  └─ main.ts          建立 app、註冊 Pinia、Router、全域樣式
       └─ App.vue      Element Plus 語系（zh-TW）、RouterView
            └─ router/index.ts
                 ├─ MainLayout   一般站（頂欄 + 主內容 + 頁尾）
                 │    └─ feature views（home / auth / user / food-library / ...）
                 └─ AdminLayout  後台（側欄 + 主內容）
                      └─ admin views（users / roles / modules / files）
```

**請求鏈**（每個 feature 均遵循此分層）：

```
View（模板） → composable（狀態 / 流程） → feature api（HTTP 呼叫）
                                                   ↓
                                       core/http/request（Axios 單例）
                                         withCredentials、換證攔截器
                                                   ↓
                                              後端 REST API
```

**守衛鏈**（每次路由切換）：

```
router.beforeEach
  └─ mergeRouteMetaFromMatched()   合併巢狀 meta
  └─ evaluateRouteAccess()         純函式：requiresAuth / allowedRoles / requiredModule(s)
        ├─ 未通過 → 導向登入或首頁、顯示 ElMessageBox 提示
        └─ 通過   → next()
```

---

## 目錄結構

```
williamkai-vue-frontend/
├── index.html              SPA 掛載點、zh-TW、SEO meta / og:*
├── vite.config.ts          外掛、alias @→src/、VITE_APP_VERSION 注入
├── package.json            版本（注入 import.meta.env.VITE_APP_VERSION）
├── tsconfig.app.json       TypeScript 設定（include auto-imports.d.ts / components.d.ts）
├── .env.development        本機環境變數（VITE_API_BASE_URL 等）
├── CONTEXT.md              領域詞彙（Food Item / Exercise / Basket / Module / Role …）
├── docs/learning/          個人學習筆記
├── docs/templates/feature/ 新功能複製用骨架（非 src，不進 Vite 掃描）
└── src/
    ├── main.ts             app 進入點
    ├── App.vue             根元件
    ├── vite-env.d.ts       Vite 環境變數 / 圖示模組型別擴充
    ├── assets/             全域樣式（main.css）、Logo 等靜態資源
    ├── components/
    │   ├── Base/           跨功能原子元件（BaseCard、BaseFormDialog …）
    │   ├── Layout/         頂欄（TheHeader、HeaderDesktop、HeaderMobile）
    │   └── ThemeToggle/    明暗切換元件
    ├── composables/        跨功能邏輯（useBaseList、useAppToc）
    ├── core/               基建層（與畫面無直接耦合）
    │   ├── http/           Axios 單例、錯誤處理、AppError 型別
    │   ├── router/         navigationGuard 純函式
    │   ├── ui/             ElMessageBox 預設、錯誤 toast、刪除確認
    │   ├── utils/          日期格式化、圖示判斷等純函式
    │   ├── types.ts        全站型別（UserRole / SystemModuleCode / PaginatedData …）
    │   └── constants.ts    全站常數（站內連結、角色顯示名對照）
    ├── features/           功能邊界目錄（每包結構見下方）
    │   ├── home/           首頁 / 關於 / 新手指南
    │   ├── auth/           登入 / 登出
    │   ├── onboarding/     初次設定
    │   ├── user/           個人資料
    │   ├── food-library/   食物庫
    │   ├── exercise-library/ 動作庫
    │   ├── diet-log/       飲食日誌（含 Basket）
    │   ├── workout-log/    訓練日誌
    │   ├── body-metric/    身體數據
    │   ├── note/           筆記（Vditor）
    │   ├── file/           檔案管理
    │   ├── finance/        財務記錄
    │   ├── analytics/      分析儀表板
    │   └── admin/          後台管理
    ├── layouts/
    │   ├── MainLayout.vue  一般站：TheHeader + RouterView + 頁尾
    │   └── AdminLayout.vue 後台：側欄 + RouterView
    ├── router/
    │   └── index.ts        合併各 feature routes、beforeEach 守衛
    └── stores/
        ├── auth.ts         登入狀態、模組權限、角色
        ├── theme.ts        明暗主題
        └── noteReader.ts   筆記閱讀器狀態
```

### Feature 內部結構（每個模組均依此慣例）

```
features/<name>/
├── api/
│   └── index.ts      僅 HTTP 呼叫，不含業務判斷與 ElMessage
├── composables/      狀態與流程，呼叫 api/
├── components/       僅此 feature 使用的 UI 元件
├── views/            頁面組裝（呼叫 composables）
├── types/            該功能的請求／回應 DTO
└── routes.ts         路由表，由 router/index.ts 匯入
```

> **例外**：`analytics` 為多 Tab 聚合儀表板（單一 `AnalyticsView`、單一路由），`components/` 依子域分子目錄（`workout/`、`diet/`、`insights/`、`shared/`），並對應多個 composable（`useAnalyticsWorkout`、`useAnalyticsDiet`、`useAnalyticsInsights`）。
>
> **新功能骨架**：複製 `docs/templates/feature/` 到 `src/features/<name>/`（不放在 `src/features/` 內，避免被 Vite auto-import／component 掃描）。

---

## Core 基建層

`src/core/` 存放與畫面無直接耦合的基建，**不放業務流程**。

| 路徑 | 職責 |
|------|------|
| `core/http/request.ts` | Axios 單例、`withCredentials`、回應攔截（`AUTH_TOKEN_EXPIRED` 換證佇列與重試）、委派 `handleError` |
| `core/http/handlingErrors.ts` | 將 Axios 錯誤轉 UI（`ElMessage`／`ElMessageBox`）、`SILENT_CODES` 靜默碼清單 |
| `core/http/errors.ts` | 前端 `AppError` 型別，攔截器拋錯格式，供 composable 的 catch 使用 |
| `core/types.ts` | 跨模組型別：`UserRole`、`SystemModuleCode`、`ModuleAccessStatus`、`PaginatedData`、`ActivityLevel`、`MenuItem`、Route meta 擴充、Turnstile 型別 |
| `core/constants.ts` | 全站常數（站內連結、GitHub 圖示 URL、角色顯示名對照 `ROLE_NAME_MAP`） |
| `core/router/navigationGuard.ts` | 路由可否進入的**純函式**（`evaluateRouteAccess`、`mergeRouteMetaFromMatched`）；供 `router/index.ts` 使用 |
| `core/router/modulePageDependencies.ts` | 模組進頁／進階功能額外套用依賴提示（`MODULE_PAGE_DEPENDENCY_HINTS`）；模組廣場與指南共用 |
| `core/utils/date.ts` | 日期／時間格式化等純函式 |
| `core/utils/iconDisplay.ts` | 判斷字串是否以 `<img>` 呈現（與 `BasePageHeader` 等圖示慣例一致） |
| `core/ui/messageBoxDefaults.ts` | `ElMessageBox` 共用選項（Alert／刪除確認等） |
| `core/ui/appErrorFeedback.ts` | `showComposableApiErrorToast`：composable catch 用，僅在錯誤未經 `handleError` 處理時補 toast |
| `core/ui/confirmDelete.ts` | 刪除確認 → API → 成功／失敗 toast，供 `useBaseList` 共用 |

**Import 慣例**：`@/core/http/request`、`@/core/http/errors`、`@/core/router/navigationGuard`、`@/core/ui/appErrorFeedback`、`@/core/utils/date`、`@/core/types`、`@/core/constants`。

---

## 認證與 HTTP

| 機制 | 說明 |
|------|------|
| **Cookie 認證** | 後端以 **HttpOnly Cookie** 下發 `access_token`／`refresh_token`；前端無法用 `document.cookie` 讀取，安全性更高 |
| **withCredentials** | `axios.create({ withCredentials: true })`；每次請求自動帶 Cookie，不在 header 注入 `Authorization` |
| **自動換證** | API 回 `code === 'AUTH_TOKEN_EXPIRED'` 時，攔截器以 `authTransport`（獨立 Axios 實例：`withCredentials`、與單例相同 timeout、**無** response interceptor）呼叫 `/v1/auth/refresh`；成功後依 `Set-Cookie` 更新 Cookie，並以回傳 `user` 呼叫 `refreshSuccess` **覆寫** Pinia session，再**重試原請求**；並行請求進入佇列等單次 refresh 完成，避免多次觸發 |
| **登出** | 須先呼叫 `authAPI.logout()` 清除伺服器 Cookie，再 `authStore.logout()` 清除 store 並導頁 |
| **Pinia 持久化** | `stores/auth` 的 `persist` 僅儲存 `user` 物件；`loginSuccess`／`refreshSuccess` 不保存 JWT 字串於記憶體；`refreshSuccess` 以後端完整 `UserInfo` **replace** session（非 merge） |
| **Cloudflare Turnstile** | 登入頁整合 Turnstile 人機驗證；Widget 型別宣告在 `core/types.ts`（`window.turnstile`） |

---

## 路由與守衛

```
router/index.ts
├── MainLayout（path: /）
│   ├── home routes        /（name: home）、/about、/articles、/guide/**
│   ├── analytics          /analytics（需任一模組）
│   ├── food-library       /food-library/**（需 FOOD_LIB）
│   ├── exercise-library   /exercise-library/**（需 EXERCISE_LIB）
│   ├── diet-log           /diet-log/**（需 DIET_LOG + BODY_METRIC + FOOD_LIB）
│   ├── workout-log        /workout-log/**（需 WORKOUT_LOG + EXERCISE_LIB）
│   ├── body-metric        /body-metric/**（需 BODY_METRIC）
│   ├── auth               /login、/logout
│   ├── user               /profile/**（需登入）
│   ├── note               /notes/**（需 NOTE）
│   └── finance            /finance/**（需 FINANCE）
├── AdminLayout（path: /admin）
│   ├── /admin/users       用戶管理
│   ├── /admin/roles       角色管理
│   ├── /admin/modules     模組申請審核
│   └── /admin/files       檔案管理
└── onboarding routes      獨立於 Layout 外
```

**Route Meta 欄位**：

| 欄位 | 型別 | 說明 |
|------|------|------|
| `requiresAuth` | `boolean` | 需登入才可進入 |
| `requiresGuest` | `boolean` | 僅未登入可進入（如登入頁） |
| `allowedRoles` | `UserRole[]` | 限定角色（如 `[UserRole.ADMIN]`） |
| `requiredModule` | `SystemModuleCode` | 需開通特定模組 |
| `requiredModulesAny` | `SystemModuleCode[]` | 開通任一模組即可（analytics 使用） |
| `requiredModulesAll` | `SystemModuleCode[]` | 須同時開通陣列內所有模組（diet-log／workout-log） |
| `skipGenderGate` | `boolean` | 略過「需先填基本資料」守衛（onboarding 頁自身使用） |

---

## Pinia 全域狀態

| Store | 路徑 | 說明 |
|-------|------|------|
| `useAuthStore` | `stores/auth.ts` | `user`（登入資訊、角色、已開通模組）；`isLoggedIn`、`isAdmin`、`hasModule(code)`、`displayName` 等計算屬性；`loginSuccess`、`logout`、`mergeSessionUser` 等動作；以 `persistedstate` 持久化 `user` |
| `useThemeStore` | `stores/theme.ts` | 明暗主題切換，持久化偏好 |
| `useNoteReaderStore` | `stores/noteReader.ts` | 筆記閱讀器的臨時狀態 |

---

## 共用元件（Base）

`src/components/Base/` 內的元件由 **unplugin-vue-components** 依**檔名**自動註冊，模板標籤必須與檔名**完全一致**（PascalCase）。

| 元件 | 用途 |
|------|------|
| `<BasePageHeader>` | 頁面標題區（標題、副標題、圖示） |
| `<BaseLogo>` | 品牌 Logo |
| `<BaseCard>` | 通用卡片外殼（slot 接收內容） |
| `<BaseCardActions>` | 卡片右上角操作按鈕組（編輯、刪除） |
| `<BaseListItem>` | 列表單行項目外殼 |
| `<BaseListActions>` | 列表行操作按鈕組 |
| `<BaseListToolbar>` | 列表頁工具列（搜尋欄、新增按鈕） |
| `<BaseFormDialog>` | 表單 Dialog 外殼（包含確認／取消） |
| `<BasePagination>` | 分頁元件（對接 `useBaseList`） |
| `<BaseLoading>` | 載入中佔位 |
| `<BaseEmptyState>` | 空狀態提示 |
| `<BaseTocList>` | 目錄（Table of Contents）列表 |
| `<BaseChart>` | ApexCharts 折線 / 長條圖封裝 |
| `<BaseDonutChart>` | ApexCharts 甜甜圈圖封裝 |

> **常見錯誤**：使用 `PageHeader`、`AppLogo`、`ListActions`、`CardActions`、`AppTocList` 等舊簡寫會觸發 Vue `Failed to resolve component`。

---

## 共用 Composables

| Composable | 路徑 | 說明 |
|---|---|---|
| `useBaseList` | `composables/useBaseList.ts` | 跨功能列表頁：分頁查詢（`fetchData`）、刪除確認（`handleDelete`）、錯誤 toast；需傳入符合 `BaseApi<T, P>` 形狀的 api 物件 |
| `useAppToc` | `composables/useAppToc.ts` | 頁面目錄（TOC）滾動追蹤邏輯 |

---

## Vite 自動載入

設定在 `vite.config.ts`。以下項目**不需手寫 import**：

| 機制 | 自動提供 |
|------|------|
| **unplugin-auto-import** | `ref`、`computed`、`reactive`、`watch`、`onMounted` 等 Vue Composition API；`useRouter`、`useRoute`；`defineStore`、`storeToRefs`（Pinia）；`ElMessage`、`ElMessageBox` |
| **dirs 掃描** | `src/composables/**`、`src/features/**/composables`、`src/stores/**` 內**具名匯出**的 composable 與 store |
| **unplugin-vue-components** | `src/components`、`src/features/**/components`、`src/layouts` 下的 `.vue` 元件（含 Base* 系列）、Element Plus 元件（按需載入樣式） |
| **unplugin-icons** | 模板中 `<i-ep-*>`（`enabledCollections: ['ep']`）；圖示集由 `package.json` 固定安裝（`autoInstall: false`），利於離線 CI |

**仍需手寫 import**：`import type { ... }`、`@/core/*`、各 feature 的 `api/index.ts`、feature `types/`、未列入 dirs 的檔案。

Build 後自動生成：`src/auto-imports.d.ts`、`src/components.d.ts`（在 `.gitignore`／`.cursorignore` 內時以本機生成為準）。

---

## 設計風格

- **佈局**：Tailwind CSS v4 排版（flex、container、spacing）；Element Plus 元件負責互動 UI（表單、Dialog、Message、Table）。
- **明暗主題**：`useThemeStore` 切換，搭配 Tailwind `dark:` 變體與 Element Plus `dark` class；預設跟隨系統。
- **響應式**：頂欄分 `HeaderDesktop` / `HeaderMobile` 兩套；主內容 `container mx-auto px-6`。
- **語系**：Element Plus 全站 `zh-TW`（在 `App.vue` 配置）。
- **版本顯示**：`package.json` 的 `version` 透過 Vite `define` 注入為 `import.meta.env.VITE_APP_VERSION`。

---

## 常用指令

| 指令 | 說明 |
|------|------|
| `npm run dev` | 開發模式（HMR，port 3000） |
| `npm run type-check` | 型別檢查（`vue-tsc --build`，與正式 build 一致） |
| `npx vue-tsc --noEmit` | 快速型別檢查（改少數檔案後可先跑） |
| `npm run lint` | ESLint（含 `--fix`，直接修正可自動修的問題） |
| `npx eslint .` | 僅檢查、不自動修（適合 CI 或確認問題清單） |
| `npm run format` | Prettier 格式化 `src/` |
| `npm run build` | **型別檢查 + 正式建置**（並行，任一失敗則失敗） |
| `npm run build-only` | 僅 Vite 打包（略過 type-check） |
| `npm run preview` | 以 `dist/` 本機預覽正式產物 |

---

## 環境變數

| 變數 | 說明 |
|------|------|
| `VITE_API_BASE_URL` | 後端 API 根路徑。本機開發可省略（fallback `http://localhost:8000`）。**production build 必須提供**（CI／`.env.production`／環境變數）；同源反向代理請明確設空字串 `VITE_API_BASE_URL=` |
| `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile Site Key（登入頁人機驗證） |
| `VITE_APP_VERSION` | 應用版本，**由 Vite define 從 `package.json` 自動注入**，無需手動填寫 |

型別宣告在 `src/vite-env.d.ts`。本機開發請複製 `.env.development` 並填入實際值。

---

## 部署前檢查

建議在乾淨環境或 CI 依序執行（產物目錄為 **`dist/`**）：

```sh
npm ci
# production build 前請注入 VITE_API_BASE_URL（同源可設空字串）
export VITE_API_BASE_URL=https://api.example.com
npm run type-check    # 可選：build 已內含，單獨跑較易定位型別錯誤
npm run lint          # 或 npx eslint .
npm run build
npm run preview       # 可選：本機 smoke test
```

**最小關卡**（時間緊）：`npm ci && VITE_API_BASE_URL=… npm run build`（已含型別檢查；缺 API env 時 build 會 fail-fast）。

---

## 變更對照表

> 降低「改一處壞另一處」的風險。

| 修改了… | 建議一併檢查 |
|---------|-------------|
| `vite.config.ts` → `AutoImport.dirs` | 新 composable／store 路徑是否在掃描內；更新 `.cursor/rules/`（`general-instructions.mdc`、`architecture.mdc`） |
| `vite.config.ts` → `Components.dirs` | 模板元件是否仍解析得到；Base 檔名與模板標籤是否一致 |
| `vite.config.ts` → `IconsResolver.enabledCollections` | 模板圖示前綴、是否已安裝對應 `@iconify-json/*` |
| `core/types.ts` → `SystemModuleCode` | `router` 各路由 `meta.requiredModule`、`TheHeader.vue` 導覽、`stores/auth` 的 `hasModule`；後端模組代碼；`core/router/modulePageDependencies.ts` 依賴提示 |
| `core/router/navigationGuard.ts` | `router/index.ts` 的 `beforeEach` 提示文案 |
| `core/router/modulePageDependencies.ts` | User 模組廣場依賴提示；Home 指南文案是否仍對齊 |
| `core/http/request.ts`（換證、Cookie） | 登入／登出／過期流程；後端 Cookie 名稱與 `AUTH_TOKEN_EXPIRED` 行為 |
| `stores/auth.ts` | 導覽列 `isLoggedIn`／`hasModule`；路由守衛；登出是否仍呼叫 `authAPI.logout()` |
| `router/index.ts` 的 `children` 合併順序 | 多規則同時匹配時的優先權 |
| 新增或改名某 feature 的 `routes.ts` | 是否已 `import` 並 spread 至正確 Layout |
| `features/analytics/` 子域元件或 composable | 是否掛在對應子目錄（`workout`／`diet`／`insights`）；`AnalyticsView` Tab 與模組權限是否一致 |
| `index.html` 的 title／meta | 與產品品牌、部署網域是否一致 |
| `tsconfig.app.json` → `include`／`paths` | `@/*` 與 Vite `resolve.alias` 是否一致 |
| `package.json` → `version` | 版本自動注入 `VITE_APP_VERSION`，無需額外修改 |

---

## IDE 推薦

- **VS Code** + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar)（請停用 Vetur）
- **Vue.js devtools**（Chromium 或 Firefox）
- 型別解析：編輯器需 Volar；CLI 使用 `vue-tsc`（見上方指令）
