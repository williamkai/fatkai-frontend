# williamkai-vue-frontend

**Vue 3 + Vite + TypeScript** 前端（Element Plus、Pinia、Tailwind、Cookie 認證）。應用程式原始碼位於 `src/`。詳細開發規範見 **`.cursorrules`（v1.3）**；本檔涵蓋**環境、常用指令、部署前檢查、架構對照、自動載入、認證、Base 元件命名與變更連動**。

個人學習筆記（白話、JS 速查、本專案走讀）見 **[`docs/learning/README.md`](docs/learning/README.md)**。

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

本機開發伺服器由 Vite 啟動；API 位址等請依專案環境變數設定（`VITE_*`，見 `vite-env.d.ts`）。

---

## 常用指令

| 指令 | 說明 |
|------|------|
| `npm run dev` | 開發模式（HMR） |
| `npm run type-check` | 型別檢查（`vue-tsc --build`，與正式 build 一致） |
| `npx vue-tsc --noEmit` | 快速型別檢查（改少數檔案後可先跑；見 `.cursorrules` 合併前檢查） |
| `npm run lint` | ESLint（腳本含 `--fix`，會直接修正可自動修的問題） |
| `npx eslint .` | 僅檢查、不自動修（適合 CI 或確認問題清單） |
| `npm run format` | Prettier 格式化 `src/` |
| `npm run build` | **型別檢查 + 正式建置**（並行執行，任一失敗則失敗） |
| `npm run build-only` | 僅 Vite 打包（略過 type-check，不建議作為最終關卡） |
| `npm run preview` | 以 `dist/` 本機預覽正式產物 |

---

## 部署前檢查

建議在乾淨環境或 CI 依序執行（產物目錄為 **`dist/`**）：

```sh
npm ci
npm run type-check    # 可選：build 已內含，單獨跑較易定位型別錯誤
npm run lint          # 或 npx eslint .
npm run build
npm run preview       # 可選：本機 smoke test
```

**最小關卡**（時間緊）：`npm ci && npm run build`（已含型別檢查）。

---

## 專案根與靜態入口

| 路徑 | 說明 |
|------|------|
| `index.html` | SPA 掛載點、`lang="zh-TW"`、`<title>`／`meta`／`og:*`（品牌與 SEO） |
| `vite.config.ts` | Vite 外掛、alias `@` → `src/`、`define` 注入 `VITE_APP_VERSION` 等 |
| `package.json` | `version` 會注入 `import.meta.env.VITE_APP_VERSION`（供 `App.vue` 等使用） |
| `src/` | 應用程式原始碼（見下方架構） |

---

## 架構總覽（資料流）

1. **`index.html`**：載入 `main.ts`、頁面 `<title>`／SEO meta（品牌文案與程式碼內命名可各自維護）。
2. **`main.ts`**：建立 `app`、註冊 **Pinia**、**Vue Router**、全域樣式。
3. **`App.vue`**：根層 **Element Plus 語系**、`RouterView`；開發模式下可於主控台輸出環境摘要（見檔內註解）。
4. **`router/index.ts`**：合併各 feature 的 `routes.ts`，掛在 **MainLayout**（一般站）或 **AdminLayout**（後台）；`beforeEach` 呼叫 **`core/router/navigationGuard`** 純函式後再 `next()` 與提示。
5. **Feature**：`views` 組裝畫面 → `composables` 狀態與流程 → `api` 僅 HTTP → 實際請求由 **`core/http/request`** 送出（`withCredentials`、Cookie 認證、換證攔截器）。
6. **全域狀態**：`stores/auth` 保存 **`user`**（模組／角色供導覽與守衛）；JWT **不**存於可被 JS 讀取的持久層（Web 依 HttpOnly Cookie）。

---

## `src/` 一層目錄對照

| 路徑 | 用途 |
|------|------|
| `assets/` | 全域樣式等靜態資源（如 `main.css`）、可供 `import` 的圖片（如 Logo） |
| `components/` | **跨功能** 共用 UI：`Base/`（原子與區塊）、`Layout/`（頂欄等）；僅單一功能使用的元件放在 `features/<名稱>/components/` |
| `composables/` | **跨功能** 共用邏輯（如 `useBaseList`、`useAppToc`）；功能內邏輯放在各 `features/*/composables/` |
| `core/` | 與畫面無直接耦合的基建（HTTP、錯誤、守衛、常數、小工具）；**不放業務流程**；子目錄見下表 |
| `features/` | 依功能切分的模組；每包通常含 `api/`、`composables/`、`views/`、`routes.ts`、`types/` |
| `features/_template/` | 新功能複製用骨架，非執行路徑 |
| `layouts/` | 全站版面：`MainLayout`、`AdminLayout` |
| `router/` | 建立 router、合併 feature 路由、`beforeEach`（決策邏輯在 `core/router/navigationGuard`） |
| `stores/` | Pinia 全域狀態（登入 `auth`、主題 `theme` 等） |

### `src/` 進入點與型別

- `main.ts`：建立 app、註冊 Pinia / Router
- `App.vue`：根元件（Element Plus 語系、`RouterView`）
- `vite-env.d.ts`：Vite 環境變數與圖示模組的型別擴充

---

## `core/` 子目錄與檔案職責（精簡）

| 路徑 | 職責 |
|------|------|
| **`core/http/request.ts`** | Axios 單例、`withCredentials`、回應攔截（`AUTH_TOKEN_EXPIRED` 換證佇列與重試）、委派 `handleError` |
| **`core/http/handlingErrors.ts`** | 將 Axios 錯誤轉 UI（`ElMessage`／`ElMessageBox`）、`SILENT_CODES` 等 |
| **`core/http/errors.ts`** | 前端 `AppError` 等型別，與攔截器拋錯格式銜接 composable |
| **`core/types.ts`** | 跨模組型別：`UserRole`、`SystemModuleCode`、`PaginatedData`、`MenuItem`、Route 擴充等 |
| **`core/router/navigationGuard.ts`** | 路由可否進入的**純函式**（auth、role、module）；供 `router/index.ts` 使用 |
| **`core/constants.ts`** | 全站常數（如站內連結、GitHub 圖示 URL、角色顯示名對照） |
| **`core/utils/date.ts`** | 日期／時間格式化等純函式 |
| **`core/utils/iconDisplay.ts`** | 判斷字串是否以 `<img>` 呈現（與 `BasePageHeader` 等圖示慣例一致） |
| **`core/ui/messageBoxDefaults.ts`** | `ElMessageBox` 共用選項（Alert／刪除確認等） |
| **`core/ui/appErrorFeedback.ts`** | Composable `catch` 用：`showComposableApiErrorToast` 僅在錯誤未經 `handleError` 處理時補 toast |
| **`core/ui/confirmDelete.ts`** | 刪除確認 → API → 成功／失敗 toast（與 `useBaseList` 共用） |

**Import 慣例**：`@/core/http/request`、`@/core/http/errors`、`@/core/router/navigationGuard`、`@/core/ui/appErrorFeedback`、`@/core/utils/date` 等；`types`／`constants` 仍為 `@/core/types`、`@/core/constants`。

---

## 認證與 HTTP（Web + Cookie）

- 後端以 **HttpOnly Cookie** 下發 `access_token`／`refresh_token`；前端 **無法** 用 `document.cookie` 讀取 refresh 是否存在。
- **`core/http/request.ts`**：`axios.create({ withCredentials: true })`；不在請求攔截器注入 `Authorization`（舊版記憶體 Bearer 已移除）。
- **換證**：API 回 `code === 'AUTH_TOKEN_EXPIRED'` 時，攔截器以**獨立** `axios.post` 呼叫 `/v1/auth/refresh`（同樣 `withCredentials`），成功後依 **Set-Cookie** 重試原請求；並行請求進入**佇列**等單次 refresh 完成。
- **登出**：須先呼叫 **`authAPI.logout()`** 清除伺服器 Cookie，再 `authStore.logout()` 與導頁（導覽列／後台側欄已對齊；`useAuth.logout` 亦同）。
- **`stores/auth`**：`persist` 僅 `user`；`loginSuccess`／`refreshSuccess` 不保存 JWT 字串於記憶體。

後端若調整換證 body 驗證（例如 `RefreshTokenInput` 之 `refresh_token` 可選以支援空 JSON `{}`），前端 types 需與 OpenAPI／實際回應一致。

---

## 共用 Base 元件與模板標籤

`components/Base/` 內檔案由 **unplugin-vue-components** 依**檔名**註冊，模板標籤必須與之**完全一致**（PascalCase）。

| 檔案 | 模板中請使用 |
|------|----------------|
| `BasePageHeader.vue` | `<BasePageHeader>` |
| `BaseLogo.vue` | `<BaseLogo>` |
| `BaseTocList.vue` | `<BaseTocList>` |
| `BaseListActions.vue` | `<BaseListActions>` |
| `BaseCardActions.vue` | `<BaseCardActions>` |
| `BaseListToolbar.vue` | `<BaseListToolbar>` |
| `BaseListItem.vue` | `<BaseListItem>` |
| `BaseCard.vue` | `<BaseCard>` |
| `BaseLoading.vue` | `<BaseLoading>` |
| `BaseEmptyState.vue` | `<BaseEmptyState>` |
| `BasePagination.vue` | `<BasePagination>` |
| `BaseFormDialog.vue` | `<BaseFormDialog>` |
| `BaseInput.vue` | `<BaseInput>` |
| `BaseChart.vue` / `BaseDonutChart.vue` | `<BaseChart>` / `<BaseDonutChart>` |

**常見錯誤**：使用 `PageHeader`、`AppLogo`、`ListActions`、`CardActions`、`AppTocList` 等舊簡寫會觸發 Vue `Failed to resolve component`。

---

## `features/` 內常見結構

- `api/index.ts`：僅 HTTP，不含業務判斷與 `ElMessage`
- `composables/`：狀態與流程，呼叫 api
- `views/`：頁面組裝
- `routes.ts`：該模組路由表，由 `router/index.ts` 匯入

目前具 `routes.ts` 的模組包括：`home`、`auth`、`user`、`onboarding`、`food-library`、`exercise-library`、`diet-log`、`workout-log`、`body-metric`、`note`、`analytics`、`admin`（及 `_template`）。

**例外：`analytics` 為多 Tab 聚合儀表板**（單一 `AnalyticsView`、單一路由），`components/` 依子域分子目錄（`workout/`、`diet/`、`insights/`、`shared/`），並對應多個 composable（`useAnalyticsWorkout`、`useAnalyticsDiet`、`useAnalyticsInsights`）。圖表與區間邏輯可放在 `utils/`、`constants/`，不必強制拆成多個 feature 資料夾。

---

## Vite 自動載入（不必重複 `import`）

設定在 **`vite.config.ts`**（檔首有完整說明）。摘要如下：

| 機制 | 效果 |
|------|------|
| **unplugin-auto-import** | `ref`、`computed`、`onMounted`、`useRouter`、`defineStore` 等 Vue／Vue Router／Pinia API；`ElMessage`、`ElMessageBox`。 |
| **dirs 掃描** | `src/composables/**`、`src/features/**/composables`、`src/stores/**` 內**具名匯出**的 composable／store 會自動註冊。 |
| **unplugin-vue-components** | `src/components`、`src/features/**/components`、`src/layouts` 下的 `.vue` 可在模板直接用標籤名；Element Plus 按需樣式；`Base*` 見上表。 |
| **unplugin-icons** | 模板中 `i-ep-*`（`enabledCollections: ep`）；`autoInstall: false`，圖示集依 `package.json` 安裝。 |

**建議仍手寫 import**：`import type { ... }`、`@/core/*`、各 feature 的 `api`／`types`、未列入 dirs 的檔案。

開發或 build 後會生成 **`src/auto-imports.d.ts`**、**`src/components.d.ts`**（若列入 `.gitignore`／`.cursorignore` 則以本機生成為準）。

---

## 變更對照表（降低「改一處壞另一處」）

| 你修改了… | 建議一併檢查 |
|-----------|-------------|
| `vite.config.ts` 的 `AutoImport.dirs` | 新 composable／store 路徑是否在掃描內；更新本表與 `.cursorrules` 0.1 |
| `vite.config.ts` 的 `Components.dirs` | 模板元件是否仍解析得到；**Base 檔名與模板標籤**是否一致 |
| `vite.config.ts` 的 `IconsResolver`／`enabledCollections` | 模板圖示前綴、是否已安裝對應 `@iconify-json/*` |
| `core/types.ts` 的 `SystemModuleCode` | `router` 各路由 `meta.requiredModule`、`TheHeader.vue` 導覽、`stores/auth`；後端模組代碼 |
| `core/router/navigationGuard.ts` | `router/index.ts` 的 `beforeEach` 內 `notify` 與提示文案 |
| `core/http/request.ts`（換證、Cookie、`withCredentials`） | 登入／登出／過期流程；後端 Cookie 名稱與 `AUTH_TOKEN_EXPIRED` 行為 |
| `stores/auth.ts` | 導覽列 `isLoggedIn`／`hasModule`、路由守衛與登出是否仍呼叫 `authAPI.logout` |
| `router/index.ts` 的 `children` **合併順序** | 多規則同時匹配時的優先權 |
| 新增或改名某 feature 的 `routes.ts` | 是否已 `import` 並 spread 至正確 Layout |
| `features/analytics/` 子域元件或 composable | 是否掛在對應子目錄（`workout`／`diet`／`insights`）；`AnalyticsView` Tab 與模組權限是否一致 |
| `index.html` 的 title／meta | 與產品品牌、部署網域是否一致 |
| `tsconfig.app.json` 的 `include`／`paths` | `@/*` 與 Vite `resolve.alias` 是否一致 |

**建議指令**：`npx vue-tsc --noEmit` 或 `npm run type-check`

---

## 附錄：架構評價與後續可調整方向（摘要）

**優點**：Feature 邊界清楚（api／composables／views／routes）、列表重用 `useBaseList`、路由守衛與 HTTP 分層、Cookie 認證後前端狀態單純。

**可改進**：`handlingErrors` 與 `request` 的職責邊界維持單向（攔截器 → `handleError` → `AppError`）即可長期維護；新增基建時優先對應子目錄（`http`／`router`／`ui`／`utils`）再放入。

---

## IDE 與瀏覽器（選用）

- **VS Code** + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar)（請停用 Vetur）
- **Vue.js devtools**（Chromium 或 Firefox）
- 型別：編輯器需 Volar 才能正確解析 `.vue`；CLI 使用 `vue-tsc`（見上方指令）
