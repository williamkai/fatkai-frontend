# `src/` 目錄說明

本資料夾為 **Vue 3 應用程式原始碼根目錄**：進入點、路由、跨頁基建與各功能模組。詳細開發規範見專案根目錄 `.cursorrules`；**擴充與連動檢查**見同檔 **0.1 維護與擴充索引**。

## 一層目錄對照

| 路徑 | 用途 |
|------|------|
| `assets/` | 全域樣式等靜態資源（如 `main.css`） |
| `components/` | **跨功能** 共用 UI（`Base/`、`Layout/`）；僅單一功能使用的元件放在 `features/<名稱>/components/` |
| `composables/` | **跨功能** 共用邏輯（如列表 `useBaseList`、筆記目錄 `useAppToc`）；功能內邏輯放在各 `features/*/composables/` |
| `core/` | 與畫面無關的基建：HTTP、錯誤型別與處理、路由守衛純函式、常數、日期工具等（**不放業務流程**） |
| `features/` | 依功能切分的模組；每包通常含 `api/`、`composables/`、`views/`、`routes.ts`、`types/` |
| `features/_template/` | 新功能複製用骨架，非執行路徑 |
| `layouts/` | 全站版面：`MainLayout`（一般站）、`AdminLayout`（後台） |
| `router/` | 建立 router、合併各 feature 路由、`beforeEach`（權限提示與導向；決策邏輯在 `core/navigationGuard`） |
| `stores/` | Pinia 全域狀態（如登入 `auth`） |

## `features/` 內常見結構

- `api/index.ts`：僅 HTTP，不含業務判斷與 `ElMessage`
- `composables/`：狀態與流程，呼叫 api
- `views/`：頁面組裝
- `routes.ts`：該模組路由表，由 `router/index.ts` 匯入

## 相關檔案

- `main.ts`：建立 app、註冊 Pinia / Router
- `App.vue`：根元件（如 Element Plus 語系、`RouterView`）
- `vite-env.d.ts`：Vite 環境變數與圖示模組的型別擴充

## Vite 自動載入（不必重複 `import`）

設定在專案根目錄 **`vite.config.ts`**（檔首有完整說明）。摘要如下：

| 機制 | 效果 |
|------|------|
| **unplugin-auto-import** | `ref`、`computed`、`onMounted`、`useRouter`、`defineStore` 等 Vue／Vue Router／Pinia API 可直接使用；`ElMessage`、`ElMessageBox` 亦同。 |
| **dirs 掃描** | `src/composables/**`、`src/features/**/composables`、`src/stores/**` 內**具名匯出**的 composable／store 會自動註冊（匯出名稱須穩定，與使用處一致）。 |
| **unplugin-vue-components** | `src/components`、`src/features/**/components`、`src/layouts` 下的 `.vue` 可在模板直接用標籤名；Element Plus 元件按需解析樣式。 |
| **圖示** | `i-ep-*`（Element Plus / Iconify `ep` 集合）；`vite-env.d.ts` 另支援腳本中 `~icons/*` 路徑。 |

**建議仍手寫 import**：`import type { ... }`、 `@/core/*`、各 feature 的 `api`／`types`、以及未列入 `dirs` 的檔案。

開發或 build 後會生成 **`src/auto-imports.d.ts`**、**`src/components.d.ts`**（供 TypeScript；專案若列入 `.gitignore`／`.cursorignore` 則以本機生成為準）。

## 變更對照表（降低「改一處壞另一處」）

以下為常見**連動點**；修改左欄時請一併核對右欄（無需全改，但漏檢易造成執行期或型別問題）。

| 你修改了… | 建議一併檢查 |
|-----------|-------------|
| `vite.config.ts` 的 `AutoImport.dirs` | 新 composable／store 路徑是否在掃描內；必要時更新本表與 `.cursorrules` 0.1 節 |
| `vite.config.ts` 的 `Components.dirs` | 模板是否仍找得到元件；同上文件同步 |
| `vite.config.ts` 的 `IconsResolver`／`enabledCollections` | 模板圖示前綴、是否已安裝對應 `@iconify-json/*` |
| `core/types.ts` 的 `SystemModuleCode` | `router` 各路由 `meta.requiredModule`、`components/Layout/TheHeader.vue` 導覽、`stores/auth` 模組判斷；後端模組代碼是否一致 |
| `core/navigationGuard.ts` 的規則 | `router/index.ts` 的 `beforeEach` 內 `notify` 與提示文案是否仍對應 |
| `router/index.ts` 的 `children` **合併順序** | 僅在出現「多規則同時可匹配」時有意義；調整前確認無路徑衝突（檔內註解已提醒） |
| 新增或改名某 feature 的 `routes.ts` | `router/index.ts` 是否已 `import` 並 spread 至正確 Layout（`MainLayout`／`AdminLayout`） |
| `tsconfig.app.json` 的 `include`／`paths` | `@/*` 與 Vite `resolve.alias` 是否仍一致 |

**建議指令**：`npx vue-tsc --noEmit`（快速確認型別；與 `.cursorrules` 0.1 節一致）。
