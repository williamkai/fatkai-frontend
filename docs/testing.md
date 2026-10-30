# 前端測試指南

本專案使用 Vitest 4、jsdom、Vue Test Utils 與 V8 coverage。測試採漸進式導入：先保護跨 Feature、高風險與容易發生非同步競態的工作流，再逐步補齊一般頁面互動。

## 常用命令

| 命令                            | 用途                                                   |
| ------------------------------- | ------------------------------------------------------ |
| `npm test`                      | 互動式 watch mode，適合本機開發                        |
| `npm run test:run`              | 單次執行全部 specs                                     |
| `npm run test:run -- <spec...>` | 單次執行指定 specs                                     |
| `npm run test:coverage`         | 執行全部 specs、coverage gate，並產生 `coverage/` 報告 |
| `npm run type-check`            | 驗證 production 與 `src/**/*.spec.ts` 的 TypeScript    |
| `npm exec -- eslint <spec...>`  | 對指定測試做非修正式 lint                              |

## 測試分層

1. 純函式與 utility：直接輸入／輸出，使用 table-driven cases 涵蓋邊界值。
2. Store 與 composable：mock API 邊界，保留真實 Vue／Pinia reactivity；persistence 應以真實 plugin 驗證 hydrate 與寫回。
3. HTTP 與第三方整合：mock transport 或 DOM event，驗證 queue、retry、timeout、cleanup 與單一錯誤回饋。
4. Component／View：使用 Vue Test Utils 驗證 props、emits、使用者互動與可見狀態；業務邏輯仍由 composable specs 負責。

Spec 與來源檔放在同一目錄，命名為 `<source>.spec.ts`。Fixtures 放在該 Feature 的 `test/`，不得把只供單一 Feature 使用的 helper 提前抽到全域。

## 撰寫規則

- 禁止 `any`；mock、fixture、callback 與 helper 都要有明確型別。
- 優先測可觀察契約，不直接存取 private state，也不要只比對 production 設定字串。
- 一個非同步動作只驗證一個 feedback owner；已由 HTTP／Vditor inline 處理的錯誤不得期待重複 toast。
- 非同步案例需涵蓋 loading、成功、失敗、重複送出、out-of-order response 或 unmount cleanup 中適用的情境。
- 單例 script loader 必須測 failure 後 Promise reset、失敗 DOM 移除與下一次 retry。
- API spec 驗證 method、path、payload 與重要 request config；元件不得直接 mock 或呼叫 API。
- 不得縮小 coverage include 或新增忽略路徑來通過門檻；先補高風險工作流，再提高門檻。

## Coverage 契約

`vitest.config.ts` 量測 `src/**/*.{ts,vue}`，只排除 specs、型別宣告與測試 fixtures。報告輸出到已由 Git 忽略的 `coverage/`：

- terminal text
- `coverage/coverage-summary.json`
- `coverage/index.html`

最低防退化門檻：

| Statements | Branches | Functions | Lines |
| ---------: | -------: | --------: | ----: |
|        91% |      85% |       85% |   92% |

目前數字是 2026-10-23 由維護者決定的一次性重設：因舊門檻（88/81/79/90）長期未達標，改以實測值（statements 86.76%、branches 79.19%、functions 78.86%、lines 88.11%）無條件捨去設定，先確保覆蓋率不再下降。此後只能調高、不得再往下調；補測試後再逐步調高。2026-10-30 依實測（statements 93.21%、branches 87.6%、functions 87.56%、lines 94.46%）調高為上表數字，保留約 1.5–2 點餘裕。

門檻以 `vitest.config.ts` 為準，最新數字由當次 `npm run test:coverage` 的 `coverage/` 報告取得。提高門檻前先確認實際覆蓋率；歷次測試數字與發版 gate 結果由 Git 歷史查閱。

## 充分性判定

本文件的「足夠」是目前風險下的最低可接受保護，不代表永久完成：

| 狀態       | 判定                                                                             |
| ---------- | -------------------------------------------------------------------------------- |
| `基本足夠` | 主要契約、成功／失敗、關鍵 async 或 consumer workflow 已測；剩餘缺口局部且低風險 |
| `部分`     | 已保護一個以上主要 workflow，但仍缺 API、UI、錯誤、race 或 destructive path      |
| `不足`     | 只有 utility、單一局部行為或極低覆蓋，無法保護 Feature 的主要使用者流程          |
| `未測`     | 沒有該 Feature 的直接 spec，或 coverage 為 0%                                    |

充分性依當次範圍、直接 specs 與執行證據判定；下列為既有測試入口，不沿用舊版 coverage 百分比或來源檔數推定現況。

## 已保護工作流

| 工作流                                                                                                                                                                                            | 主要 specs                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| HttpOnly Cookie auth store、Role／Module、Pinia persistence                                                                                                                                       | `src/stores/auth.spec.ts`                                                                     |
| public／guest／auth／admin／Module／gender route guard、實際 route registry／redirect／feedback／title                                                                                            | `src/router/navigationGuard.spec.ts`、`src/router/index.spec.ts`                              |
| Cookie transport、refresh single-flight／queue、語意失敗、invalid／failed auth、logout 降級與 method wrappers                                                                                     | `src/core/http/request.spec.ts`                                                               |
| 帳密登入、logout fail-closed、Google OAuth state 與安全導向                                                                                                                                       | `src/features/auth/composables/*.spec.ts`                                                     |
| File upload `FormData`／`timeout: 0`                                                                                                                                                              | `src/features/file/api/index.spec.ts`                                                         |
| Note image Module／MIME／URL／Markdown 安全與 inline error                                                                                                                                        | `src/features/note/composables/useNoteUpload.spec.ts`                                         |
| Turnstile singleton failure reset／DOM cleanup／retry                                                                                                                                             | `src/features/auth/composables/loadTurnstileScript.spec.ts`                                   |
| `useBaseList` loading、搜尋、錯誤與 stale response                                                                                                                                                | `src/composables/useBaseList.spec.ts`                                                         |
| Food Library composable、元件與 View 主要互動                                                                                                                                                     | `src/features/food-library/**/*.spec.ts`                                                      |
| Food Recommendation API、條件與範圍、stale response、Selection 確認與失敗保留、Preference、Blocklist，以及推薦面板與篩選元件 | `src/features/food-recommendation/**/*.spec.ts` |
| Finance account hierarchy utility                                                                                                                                                                 | `src/features/finance/utils/accountHierarchy.spec.ts`                                         |
| Admin 全部 API／composable／components／views：User／Role／Module、File／Food／Exercise 圖片操作、權限審核、destructive CRUD、stale response、duplicate submit 與 accessible actions              | `src/features/admin/**/*.spec.ts`                                                             |
| Finance API／composable／page flow／utility：CRUD、階層與日期篩選、summary/report latest-wins、privacy、封存／刪除與 mutation 防重入                                                         | `src/features/finance/{api,composables,utils}/*.spec.ts`                                      |
| Finance components 與 views：表單 validation／hydrate、卡片狀態、privacy、empty／loading、consumer wiring、篩選、分頁、圖表 formatter 與 accessible actions                       | `src/features/finance/{components,views}/**/*.spec.ts`                                        |
| Diet Log API、營養 rounding、Basket 上限、Dashboard stale response、batch failure／duplicate submit 與 Drawer timer cleanup                                                                       | `src/features/diet-log/{api,composables,utils}/*.spec.ts`                                     |
| Diet Log components 與 View：圖表目標／超標、日期／營養摘要、餐別編輯、搜尋／分頁／Basket、empty/loading、consumer wiring 與 accessible actions                                         | `src/features/diet-log/{components,views}/*.spec.ts`                                          |
| Workout Log API、range partial data、Session sets／跨午夜 payload／duplicate submit、live 與 rest timer cleanup                                                                                   | `src/features/workout-log/{api,composables}/*.spec.ts`                                        |
| Workout Log composables、utils、components 與 View：週／月／自訂範圍、History／Exercise selector、Session／Rest、Web Audio／Vibration、consumer wiring 與 accessible actions | `src/features/workout-log/**/*.spec.ts`                                                       |
| Body Metric API、range／latest stale response、partial range、CRUD、表單防重入與刪除結果刷新                                                                                                      | `src/features/body-metric/{api,composables}/*.spec.ts`                                        |
| Body Metric 表單、日期 toolbar、摘要、歷史 board/list、趨勢圖與 View：validation、range、partial、empty/loading、雙 Y 軸、consumer wiring 與 accessible actions                                   | `src/features/body-metric/{components,views}/**/*.spec.ts`                                    |
| User API、Profile／Module／搜尋捷徑 session 同步、validation、失敗回饋與 duplicate submit                                                                                                         | `src/features/user/{api,composables}/*.spec.ts`                                               |
| User preferences cache、goal hints、Profile／Module／搜尋捷徑 UI、disabled/loading 與 query tab                                                                                                   | `src/features/user/{composables,components,views}/*.spec.ts`                                  |
| Auth API、註冊／驗證／重送、Turnstile token、duplicate submit、倒數導向與 unmount cleanup                                                                                                         | `src/features/auth/{api,composables}/*.spec.ts`                                               |
| Turnstile widget lifecycle／retry／prop change／late response 與 Auth Views 狀態／表單 wiring／label 關聯                                                                                     | `src/features/auth/{components,views}/*.spec.ts`                                              |
| Exercise Library API／list CRUD／duplicate submit／delete ownership／filters／form／grid-list／empty 與 icon fallback                                                                             | `src/features/exercise-library/**/*.spec.ts`                                                  |
| 日期／URL／icon／paginated range utilities 與 responsive media-query cleanup                                                                                                                      | `src/core/utils/*.spec.ts`、`src/composables/useResponsiveDatePickerPlacement.spec.ts`        |
| Theme／Note reader persistence、DOM class、舊字級遷移、步進與上下界                                                                                                                               | `src/stores/theme.spec.ts`、`src/features/note/stores/noteReader.spec.ts`、`src/features/note/constants/noteReaderFont.spec.ts` |
| Note API、私人／公開 CRUD 與列表、嚴格路由 ID、stale response、儲存／刪除防重入、TOC 與 unmount cleanup                                                                                           | `src/features/note/{api,composables,utils}/**/*.spec.ts`                                      |
| Note 卡片／側欄／字級／Vditor editor-preview／五個 Views／layout 的互動、錯誤 fallback、upload pending、鍵盤與 accessible names                                                                   | `src/features/note/{components,views,layouts}/**/*.spec.ts`                                   |
| Analytics 日期、Module gate、partial failure、latest-wins、分頁互動，以及體重趨勢本機計算與後端黃金資料比對           | `src/features/analytics/**/*.spec.ts`                                                         |
| Header 訪客／登入／Module 選單、Admin 權限入口、desktop／mobile logout、主題切換與三種 Layout router-view／頁尾                                                                                   | `src/components/{Layout,ThemeToggle}/**/*.spec.ts`、`src/layouts/*.spec.ts`                   |
| Home 模組目錄／CTA 權限、訪客與會員入口、domain notice、TOC/hash 捲動、主頁與指南文章                                                                                                    | `src/features/home/**/*.spec.ts`                                                              |
| Onboarding Profile 五步 validation／preset／session sync／late response、Body 初值 mutation，以及三個 View 的欄位、導覽、loading 與 accessible names                                              | `src/features/onboarding/**/*.spec.ts`                                                        |
| 應用程式入口的 Pinia persistence、auth handlers、持久 session 同步、失敗保留快取、router/mount 時序與繁中頂層 provider                                                                            | `src/main.spec.ts`、`src/App.spec.ts`                                                         |
| Coaching 邀請、課表與匯入邏輯；首頁、學員頁、加入頁，以及學員覆寫、課表編輯／挑選、訓練紀錄等面板互動 | `src/features/coaching/**/*.spec.ts`，尚缺面向見 [健身指導](planning/fitness-coaching.md) |
| Chat 房間、訊息、WebSocket 生命週期與 UI | `src/features/chat/**/*.spec.ts` |
| Web Push 訂閱、取消與設定 UI | `src/features/notification/**/*.spec.ts` |
| Date Invite 管理、訪客回覆、地點與表單 | `src/features/date-invite/**/*.spec.ts` |
| Image Transform 上傳、輪詢、詳情與列表 | `src/features/image-transform/**/*.spec.ts` |
| Life Calculator 對象、目標與時間軸 | `src/features/life-calculator/**/*.spec.ts` |
| Local Mirror、游標、排程與各 feature 離線資料層 | `src/offline/**/*.spec.ts`、`src/features/*/offline/*.spec.ts` |

## 需實際環境驗證的範圍

- 真實 HttpOnly Cookie、跨分頁 session、後端 Role／Module 授權與帳號切換。
- 原生 IndexedDB 升級、Service Worker 更新、已安裝 PWA 的離線草稿與持久儲存；未結項目只在 [current.md](code-review/current.md) 維護。
- Cloudflare Turnstile、OAuth redirect、Vditor 附件、ApexCharts SVG、Web Audio／Vibration 與實際上傳儲存服務。
- 真實時區、DST、後端分頁與聚合資料；responsive 版面、Element Plus overlay、鍵盤焦點、讀屏與瀏覽器 history。
- Coaching 雙帳號流程依 [健身指導](planning/fitness-coaching.md) 第 4 節驗證。

### Web Push

`public/push-sw.js` 透過 `vite.config.ts` 的 `workbox.importScripts` 載入至 `generateSW` 產物。`npm run dev` 可測訂閱 UI，實際通知須以設定好 API base 的 production build 搭配 `npm run preview` 驗證。

1. 從設定頁主動啟用通知，確認權限、訂閱及 `POST /v1/notifications/subscriptions` 成功；iOS 使用已加到主畫面的 PWA。
2. 從另一個帳號送訊息，依後端的在線／封鎖排除規則驗證通知；關閉目標分頁後也要驗證。
3. 點通知應回到對應聊天室。後端 payload 的 `/chat/{room_id}` 與前端路由需同步；改路由時一併核對後端，另驗無效／跨站 URL 退回本站首頁。
4. 驗證取消訂閱、登出清理與失敗時的提示。廠商回 404／410 的失效訂閱清理由後端負責，須另驗投遞端。

jsdom 只保護前端契約；整合驗證結果記入審查續接點，不以單元測試取代真機與真實服務。
