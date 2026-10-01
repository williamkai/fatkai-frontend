# 前端測試指南

本專案使用 Vitest 4、jsdom、Vue Test Utils 與 V8 coverage。測試採漸進式導入：先保護跨 Feature、高風險與容易發生非同步競態的工作流，再逐步補齊一般頁面互動。

## 常用命令

| 命令 | 用途 |
|---|---|
| `npm test` | 互動式 watch mode，適合本機開發 |
| `npm run test:run` | 單次執行全部 specs |
| `npm run test:run -- <spec...>` | 單次執行指定 specs |
| `npm run test:coverage` | 執行全部 specs、coverage gate，並產生 `coverage/` 報告 |
| `npm run type-check` | 驗證 production 與 `src/**/*.spec.ts` 的 TypeScript |
| `npm exec -- eslint <spec...>` | 對指定測試做非修正式 lint |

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
|---:|---:|---:|---:|
| 88% | 81% | 79% | 90% |

2026-10-01 baseline（461 files／3,358 tests）：

| Statements | Branches | Functions | Lines |
|---:|---:|---:|---:|
| 89.06% | 82.04% | 82.96% | 90.59% |

門檻刻意低於目前 baseline，目的是先阻止明顯倒退。每完成一個高風險批次，應重跑 `npm run test:coverage`，確認數字後再小幅提高門檻。

## 充分性判定

本文件的「足夠」是目前風險下的最低可接受保護，不代表永久完成：

| 狀態 | 判定 |
|---|---|
| `基本足夠` | 主要契約、成功／失敗、關鍵 async 或 consumer workflow 已測；剩餘缺口局部且低風險 |
| `部分` | 已保護一個以上主要 workflow，但仍缺 API、UI、錯誤、race 或 destructive path |
| `不足` | 只有 utility、單一局部行為或極低覆蓋，無法保護 Feature 的主要使用者流程 |
| `未測` | 沒有該 Feature 的直接 spec，或 coverage 為 0% |

全專案目前判定為 `基本足夠`：所有 Feature、高風險基礎設施、應用程式入口與跨 Feature mutation 語意失敗皆有直接保護，完整 coverage、型別、lint 與 production build gate 已通過。真實 HttpOnly Cookie、第三方服務、responsive 視覺及瀏覽器 history 等仍屬需連接實際環境的 E2E 邊界，不以 jsdom 測試假裝取代。

## 逐 Feature 測試矩陣

下表以直接 spec 與 2026-07-25 V8 lines coverage 判定。`API`、`Composable`、`UI` 數字格式為「來源檔／spec 檔」。

| Feature | API | Composable | UI | Lines | 充分性 | 主要缺口 |
|---|---:|---:|---:|---:|---|---|
| `admin` | 7／7 | 6／6 | 9／9 | 87.98% | `基本足夠` | 真實後端 admin 權限、檔案儲存、Element Plus table／overlay 與跨頁操作仍需 E2E |
| `analytics` | 1／1 | 3／3 | 21／21 | 93.72% | `基本足夠` | 真實 ApexCharts 渲染、後端聚合資料與跨時區瀏覽器整合仍需 E2E |
| `auth` | 1／1 | 8／8 | 6／6 | 86.10% | `基本足夠` | 真實 Cloudflare widget／Cookie／OAuth redirect 仍需瀏覽器 E2E |
| `body-metric` | 1／1 | 2／2 | 7／7 | 88.30% | `基本足夠` | 真實 Element Plus date/input、Apex SVG、後端 range pagination 與跨時區 E2E |
| `diet-log` | 1／1 | 3／3 | 5／5 | 89.49% | `基本足夠` | 真實 Element Plus Drawer/input、Apex SVG、Cookie batch API 與跨時區瀏覽器整合仍需 E2E |
| `exercise-library` | 1／1 | 1／1 | 5／5 | 86.64% | `基本足夠` | 真實後端 public/private Wiki 權限與圖片 URL 仍需 E2E |
| `file` | 1／1 | — | — | 100.00% | `基本足夠` | 真實後端 large upload／Cookie 整合仍需 E2E |
| `finance` | 8／7 | 13／13 | 23／23 | 92.01% | `基本足夠` | 真實 Cookie API、Element Plus overlay、圖表 SVG 與跨頁瀏覽器流程仍需 E2E |
| `food-library` | 1／1 | 1／1 | 7／7 | 81.34% | `基本足夠` | 真實後端 public／private 權限、Element Plus 表單與 responsive 瀏覽器走查仍需 E2E |
| `home` | — | 2／2 | 18／11 | 89.79% | `基本足夠` | 8 篇純文章 view 以 table-driven 單一 spec 維護；真實 responsive sticky TOC、圖片素材與 history/back-forward 仍需 E2E |
| `note` | 1／1 | 9／9 | 11／11 | 95.66% | `基本足夠` | 真實 Vditor CDN／貼圖、後端 private/public 權限與瀏覽器視覺仍需 E2E |
| `onboarding` | — | 1／1 | 3／3 | 88.15% | `基本足夠` | 寫入沿用已測 User／Body Metric API；真實後端跨步流程與跨 composable gate 依 known-design §14 留待整合／E2E |
| `user` | 1／1 | 7／7 | 4／4 | 94.46% | `基本足夠` | 真實 Element Plus date/input 與後端 Cookie／Module 申請仍需 E2E |
| `workout-log` | 1／1 | 7／7 | 12／12 | 86.47% | `基本足夠` | 真實 Web Audio／Vibration、Element Plus Drawer/input、Cookie range API 與跨時區瀏覽器整合仍需 E2E |

## 共用層測試矩陣

| 層級 | 直接 specs | 充分性 | 主要缺口 |
|---|---|---|---|
| `src/core/http` | `request.spec.ts`、`handlingErrors.spec.ts` | `基本足夠` | 真實 HttpOnly Cookie、跨分頁 session 與後端 logout／refresh 整合仍需 E2E |
| `src/router` | `navigationGuard.spec.ts`、`src/router/index.spec.ts` | `基本足夠` | 真實 history base、lazy chunk 載入失敗與瀏覽器 back／forward 仍需 E2E |
| `src/core/ui` | `appErrorFeedback.spec.ts`、`confirmDelete.spec.ts` | `基本足夠` | message box defaults 目前由呼叫端間接驗證 |
| `src/core/utils` | `date.spec.ts`、`url.spec.ts`、`iconDisplay.spec.ts`、`paginatedFetch.spec.ts` | `基本足夠` | 真實時區／DST 仍需瀏覽器或跨 TZ 整合驗證 |
| `src/composables` | 4／4 composables 有直接 spec | `基本足夠` | 真實瀏覽器 scroll／layout 與跨 Feature consumer 整合 |
| `src/stores` | `auth.spec.ts`、`theme.spec.ts`、`noteReader.spec.ts` | `基本足夠` | 真實 reload 與跨分頁 storage 同步仍需瀏覽器 E2E |
| `src/components/Base` | 14／14 | `基本足夠` | 真實 ApexCharts canvas/SVG、resize 與瀏覽器視覺仍需 E2E |
| `src/components/Layout`／`src/layouts`／`ThemeToggle` | 7／7 | `基本足夠` | 真實 Element Plus dropdown、responsive CSS 與瀏覽器鍵盤走查仍需 E2E |
| `src/router/index.ts` | `index.spec.ts` | `基本足夠` | 已驗證實際 route registry、navigation、redirect、feedback 與 title；真實 history／lazy chunks 仍需 E2E |
| `src/App.vue`／`src/main.ts` | `App.spec.ts`、`main.spec.ts` | `基本足夠` | 已驗證頂層 locale／RouterView、Pinia persistence、auth handlers、session 同步、語意／transport failure 與 router/mount 時序；真實瀏覽器 hard redirect 仍需 E2E |

## 已保護工作流

| 工作流 | 主要 specs |
|---|---|
| HttpOnly Cookie auth store、Role／Module、Pinia persistence | `src/stores/auth.spec.ts` |
| public／guest／auth／admin／Module／gender route guard、實際 route registry／redirect／feedback／title | `src/router/navigationGuard.spec.ts`、`src/router/index.spec.ts` |
| Cookie transport、refresh single-flight／queue、語意失敗、invalid／failed auth、logout 降級與 method wrappers | `src/core/http/request.spec.ts` |
| 帳密登入、logout fail-closed、Google OAuth state 與安全導向 | `src/features/auth/composables/*.spec.ts` |
| File upload `FormData`／`timeout: 0` | `src/features/file/api/index.spec.ts` |
| Note image Module／MIME／URL／Markdown 安全與 inline error | `src/features/note/composables/useNoteUpload.spec.ts` |
| Turnstile singleton failure reset／DOM cleanup／retry | `src/features/auth/composables/loadTurnstileScript.spec.ts` |
| `useBaseList` loading、搜尋、錯誤與 stale response | `src/composables/useBaseList.spec.ts` |
| Food Library composable、元件與 View 主要互動 | `src/features/food-library/**/*.spec.ts` |
| Finance account hierarchy utility | `src/features/finance/utils/accountHierarchy.spec.ts` |
| Admin 全部 API／composable／components／views：User／Role／Module、File／Food／Exercise 圖片操作、權限審核、destructive CRUD、stale response、duplicate submit 與 accessible actions | `src/features/admin/**/*.spec.ts` |
| Finance 全部 API／composable／page flow／utility：CRUD、階層與日期篩選、summary/report latest-wins、privacy、封存／刪除與 mutation 防重入 | `src/features/finance/{api,composables,utils}/*.spec.ts` |
| Finance 全部 15 個 components 與 8 個 views：表單 validation／hydrate、卡片狀態、privacy、empty／loading、consumer wiring、篩選、分頁、圖表 formatter 與 accessible actions | `src/features/finance/{components,views}/**/*.spec.ts` |
| Diet Log API、營養 rounding、Basket 上限、Dashboard stale response、batch failure／duplicate submit 與 Drawer timer cleanup | `src/features/diet-log/{api,composables,utils}/*.spec.ts` |
| Diet Log 全部 4 個 components 與 View：圖表目標／超標、日期／營養摘要、餐別編輯、搜尋／分頁／Basket、empty/loading、consumer wiring 與 accessible actions | `src/features/diet-log/{components,views}/*.spec.ts` |
| Workout Log API、range partial data、Session sets／跨午夜 payload／duplicate submit、live 與 rest timer cleanup | `src/features/workout-log/{api,composables}/*.spec.ts` |
| Workout Log 全部 7 個 composables、3 個 utils、11 個 components 與 View：週／月／自訂範圍、History／Exercise selector、Session／Rest、Web Audio／Vibration、consumer wiring 與 accessible actions | `src/features/workout-log/**/*.spec.ts` |
| Body Metric API、range／latest stale response、partial range、CRUD、表單防重入與刪除結果刷新 | `src/features/body-metric/{api,composables}/*.spec.ts` |
| Body Metric 表單、日期 toolbar、摘要、歷史 board/list、趨勢圖與 View：validation、range、partial、empty/loading、雙 Y 軸、consumer wiring 與 accessible actions | `src/features/body-metric/{components,views}/**/*.spec.ts` |
| User API、Profile／Module／搜尋捷徑 session 同步、validation、失敗回饋與 duplicate submit | `src/features/user/{api,composables}/*.spec.ts` |
| User preferences cache、goal hints、Profile／Module／搜尋捷徑 UI、disabled/loading 與 query tab | `src/features/user/{composables,components,views}/*.spec.ts` |
| Auth API、註冊／驗證／重送、Turnstile token、duplicate submit、倒數導向與 unmount cleanup | `src/features/auth/{api,composables}/*.spec.ts` |
| Turnstile widget lifecycle／retry／prop change／late response 與 Auth 五個 View 狀態／表單 wiring／label 關聯 | `src/features/auth/{components,views}/*.spec.ts` |
| Exercise Library API／list CRUD／duplicate submit／delete ownership／filters／form／grid-list／empty 與 icon fallback | `src/features/exercise-library/**/*.spec.ts` |
| 日期／URL／icon／paginated range utilities 與 responsive media-query cleanup | `src/core/utils/*.spec.ts`、`src/composables/useResponsiveDatePickerPlacement.spec.ts` |
| Theme／Note reader persistence、DOM class、舊字級遷移、步進與上下界 | `src/stores/{theme,noteReader}.spec.ts`、`src/features/note/constants/noteReaderFont.spec.ts` |
| Note API、私人／公開 CRUD 與列表、嚴格路由 ID、stale response、儲存／刪除防重入、TOC 與 unmount cleanup | `src/features/note/{api,composables,utils}/**/*.spec.ts` |
| Note 卡片／側欄／字級／Vditor editor-preview／五個 Views／layout 的互動、錯誤 fallback、upload pending、鍵盤與 accessible names | `src/features/note/{components,views,layouts}/**/*.spec.ts` |
| Analytics 四個 API、日期／月份／缺口／圖表 transforms、三個 composable 的 Module gate、partial failure、latest-wins，以及全部 21 個 Vue UI 的 tabs／empty／chart／summary／toolbar 互動 | `src/features/analytics/**/*.spec.ts` |
| Header 訪客／登入／Module 選單、Admin 權限入口、desktop／mobile logout、主題切換與三種 Layout router-view／頁尾 | `src/components/{Layout,ThemeToggle}/**/*.spec.ts`、`src/layouts/*.spec.ts` |
| Home 模組目錄／CTA 權限、訪客與會員入口、domain notice、TOC/hash 捲動、3 個主頁與 8 篇指南文章 | `src/features/home/**/*.spec.ts` |
| Onboarding Profile 五步 validation／preset／session sync／late response、Body 初值 mutation，以及三個 View 的欄位、導覽、loading 與 accessible names | `src/features/onboarding/**/*.spec.ts` |
| 應用程式入口的 Pinia persistence、auth handlers、持久 session 同步、失敗保留快取、router/mount 時序與繁中頂層 provider | `src/main.spec.ts`、`src/App.spec.ts` |

## 測試發現並一併修復的 production 問題

下列問題都先由自動化案例重現，再以同一案例作為 regression test；不是為提高 coverage 而改寫 production 行為。

| 批次 | 問題與影響 | 修復與原因 | 證據 |
|---|---|---|---|
| HTTP refresh 語意失敗 | `/v1/auth/refresh` 若以 HTTP 200 回傳 `result: false` 或缺少 data，攔截器仍更新 session 並重送原受保護請求，可能把已失效憑證誤判為成功。 | 重送前同時驗證 `result` 與 payload；語意失敗轉成 handled `AppError`、拒絕整個 queue、清除 session，且不觸發 `onRefreshSuccess`。 | `src/core/http/request.ts:161` 與 `request.spec.ts` |
| HTTP 強制登出鎖跨 session | `isForcingReLogin` 一旦設為 true 永不恢復；使用者在 SPA 重新登入後，下一次憑證失效不再呼叫 logout／`onAuthFail`，會留下幽靈 session。 | 改為同一波請求共用的 Promise single-flight，完成後在 `finally` 清除；既避免並行重複 logout，也允許新登入 session 再次失效時正常清理。logout transport 失敗改記錄警告後 fail-closed 清前端。 | `src/core/http/request.ts:84`、`:112` 與 `request.spec.ts` |
| Food Library mutation 業務失敗 | 新增／更新食物只等待 Promise；後端回 `result: false` 時仍顯示成功、關閉表單並刷新，使用者輸入也會消失。 | 兩條 mutation 均先檢查 `response.result`；失敗顯示後端或 fallback 訊息、回傳 false 並保留表單。刪除另由共用 confirm flow 驗證相同契約，避免重複 feedback owner。 | `src/features/food-library/composables/useFoodList.ts:57`、`:72` 與對應 spec |
| Guide hash 解析 | 指南直接把 URL hash 傳給 `document.querySelector`；含 percent encoding、空白或非法 CSS selector 的錨點可能拋例外，使指南掛載／跳轉中斷。 | 改以 `decodeURIComponent` 後的 `getElementById` 安全查找；非法 encoding 記錄警告並回退到頁首，不讓 public guide 白頁。 | `src/features/home/composables/useGuidePageFlow.ts:23`、`:39`、`:81` 與對應 spec |
| Guide 行動目錄可及性 | 右下目錄 FAB 與多個 icon-only 控制只有視覺 icon／title，沒有穩定 accessible name、expanded state 或受控面板關聯；圖片說明也未關聯內容。 | 所有控制補 `type=button` 與動態 `aria-label`；FAB 補 `aria-expanded/controls`，目錄面板加 id/name；圖片 caption toggle 以唯一 id 建立 controls 關聯。 | `src/features/home/views/GuideView.vue:48`、`:110`、`:189`、`components/GuideMediaFigure.vue:14` 與對應 specs |
| Onboarding 非有限數值 | `target_weight_kg=NaN` 與 `weight=Infinity` 不會命中原本的 null／大小比較，可能把無效數值送往 Profile 或 Body Metric API。 | 目標體重與初始體重均先用 `Number.isFinite` 驗證，再做既有範圍檢查；NaN／Infinity 與零／負值皆停留原步驟。 | `src/features/onboarding/composables/useOnboardingWizard.ts:263`、`:411` 與對應 spec |
| Onboarding 初始化 late response | Profile wizard 掛載時的 `getMe` 在元件已卸載後仍會 refresh session、寫 auth store 或顯示錯誤，造成離開頁面後的晚到副作用。 | 初始化讀取加入獨立 operation generation 與 unmount gate；API、refresh 後與 catch/finally 都只允許目前且仍掛載的 operation 寫入。 | `src/features/onboarding/composables/useOnboardingWizard.ts:73`、`:183`、`:385` 與對應 spec |
| Onboarding 表單可及性 | Profile 多數 Element Plus 欄位、macro switch/presets 與 Body date/activity 缺固定 name／accessible name；儲存狀態未標示 busy。 | 補 id、name、`aria-label`、nickname autocomplete、preset `aria-pressed`、表單名稱與 primary `aria-busy`，保留原本 UI/業務 ownership。 | `src/features/onboarding/views/OnboardingProfileWizardView.vue:75`、`:84`、`:244`、`:344`、`OnboardingBodyView.vue:48` 與對應 specs |
| Bootstrap session 語意失敗 | `GET /users/me` 若以 HTTP 200 回傳 `result:false` 且仍夾帶 data，入口會刷新權限並覆寫 auth store；transport error 也被空 catch 完全吞掉，無法診斷。 | 同步前同時驗證 `result`／data；失敗時保留持久化快取但不寫 session，並以 `console.warn` 留下語意或 transport 診斷，應用仍照常掛載。 | `src/main.ts:46` 與 `src/main.spec.ts` |
| 跨 Feature mutation 語意失敗 | Auth、Exercise、Body Metric、Diet Log、Finance Account／Category／Budget／Goal／Transaction，以及 User Profile／Module／preferences／session refresh 共 32 條操作只等待 Promise；後端 HTTP 200／`result:false` 時可能誤報成功、關閉表單、刷新或污染 session。 | 每條操作均在成功副作用前檢查 `result`（需要 payload 的流程也檢查 data）；失敗顯示後端或 fallback 訊息、回傳 false/null 並保留畫面與 session。刪除流程把 false 回傳共用 confirm helper，避免成功 toast／afterSuccess。 | `useAuth.ts:31`、`useExerciseList.ts:60`、`useBodyMetric.ts:124`、`useDietLog.ts:73`、Finance 五個 composables、User 四個 composables 與各自 `result=false` specs |

## 最終驗證

2026-10-01（v0.38.0 發版前）已完成下列 gate：

| Gate | 結果 |
|---|---|
| `npm run test:coverage` | 461 files／3,358 tests 全數通過；S 89.06%／B 82.04%／F 82.96%／L 90.59% |
| `npm run type-check` | 通過；須與 Vite build 依序執行，避免兩者同時更新 auto-import 宣告造成假失敗 |
| `npm exec -- eslint .` | 全專案非修正式 lint 通過 |
| `VITE_API_BASE_URL= npm run build-only` | production build 與 PWA 產物通過；僅保留已知 chunk size／Browserslist 資料提示 |
| `git diff --check` | 通過 |
| Admin | User 狀態切換與 Module 編輯可在前一請求完成前重複送出 PATCH，造成重複寫入與提示。 | 在 Composable 寫入入口加入 `isSaving`／`isSavingModule` 防重入；UI disabled 只能改善點擊，業務層仍需保護程式化重複觸發。 | `src/features/admin/composables/useAdminUser.ts:102`、`useAdminModule.ts:99` 與對應 specs |
| 共用列表／Admin `result: false` | `useBaseList` 刪除、Admin User／Role／Module 更新與孤兒檔案清理只等待 Promise，不檢查業務結果；後端拒絕操作仍會顯示成功並刷新。 | 每條 mutation 先檢查 `response.result`；失敗顯示 API message、回傳 false 並保留畫面狀態，不執行成功 toast／刷新。共用修復同步保護所有使用 `useBaseList` 的 Feature。 | `src/composables/useBaseList.ts:89`、`src/features/admin/composables/useAdminFile.ts:114`、`useAdminRole.ts:59`、`useAdminModule.ts:86`、`useAdminUser.ts:112` 與對應 specs |
| Admin 權限審核重複操作 | 核准、拒絕與撤銷可在前一請求或確認框完成前再次觸發，可能重複 POST，且 `result: false` 也會誤報成功。 | 以 `isSavingAccess` 鎖定整段權限操作，按鈕同步 disabled；核准／撤銷皆檢查業務結果，`finally` 保證成功、取消或失敗後釋放。 | `src/features/admin/composables/useAdminModule.ts:133`、`:172`、`:195`、`components/AdminModuleAudit.vue:108` 與對應 specs |
| Admin Role／Module 讀取競態 | Role 與 Module 清單可因掛載載入、更新後刷新或程式化重讀而重疊，較舊 response 可能覆蓋最新設定並提早關閉 loading。 | 兩條清單讀取加入 generation latest-wins，只有最新請求可寫入 state、處理錯誤與結束 loading。 | `src/features/admin/composables/useAdminRole.ts:35`、`useAdminModule.ts:65` 與對應 specs |
| Admin 操作可及性 | Role／Module／User icon actions、權限狀態與檔案篩選、檔案預覽及模組 tabs 缺可靠用途名稱，螢幕閱讀器難以分辨每列操作。 | 依目標 User／Role／Module／檔名補動態 `aria-label`，篩選與 tabs 補群組名稱，icon buttons 補 `type=button`。 | `src/features/admin/components/AdminModuleAudit.vue:36`、`AdminModuleSetting.vue:53`、`src/features/admin/views/AdminRoleView.vue:63`、`AdminFileView.vue:62`、`AdminUserView.vue:111` 與對應 specs |
| Finance | 帳戶新增／編輯、子帳分割、帳戶封存、交易新增／編輯共四條流程可重複送出。 | 各 mutation flow 使用獨立 submitting state，避免互不相關操作共用鎖，也讓 Dialog 能顯示正確 loading。 | `src/features/finance/composables/useFinanceAccountPageFlow.ts:91`、`:115`、`:168`，`useFinanceTransactionPageFlow.ts:86` |
| Diet Log | 批次儲存連點會送出兩次 batch API，可能建立重複飲食紀錄。 | `handleBatchSave` 在建立 payload 前檢查並設定 `isSubmitting`，完成或失敗都於 `finally` 釋放。 | `src/features/diet-log/composables/useDietLogManagerFlow.ts:129` 與對應 spec |
| Diet Log 載入期間操作 | `DietLogMealGroup` 雖接收 `loading`，新增、編輯與刪除入口仍會送出事件；Dashboard 刷新期間可重複建立或修改紀錄。 | 所有餐別 mutation 入口在元件內檢查 `loading`，對可直接控制的按鈕同步 `disabled` 並標示 `aria-busy`；不能只依賴上層 loading overlay。 | `src/features/diet-log/components/DietLogMealGroup.vue:30`、`:53`、`:76`、`:129`、`:156` 與對應 spec |
| Diet Log 鍵盤／可及性 | 食物卡片、空餐別與 Basket header 使用可點擊 `div`，鍵盤無法操作；圖表、日期、搜尋、移除與份數等 icon/input 缺用途名稱。 | 將互動容器改為原生 button，補 `type`、動態 `aria-label`、`aria-expanded`／`aria-controls`、progressbar 與 loading status 語意，裝飾層排除輔助技術。 | `src/features/diet-log/components/DietLogManager.vue:61`、`:88`、`:141`、`:215`、`DietLogChart.vue:111`、`DietLogSummary.vue:123` 與對應 specs |
| Workout Log | Session 儲存可重複送出，可能建立重複訓練紀錄。 | `handleSessionSubmit` 加入 Composable 層防重入，成功與失敗皆恢復狀態。 | `src/features/workout-log/composables/useWorkoutLog.ts:219` 與對應 spec |
| Workout Log mutation 業務失敗 | 新增、更新與刪除只等待 Promise；後端回 `result: false` 時仍顯示成功、刷新或關閉 Session Manager。 | 三條 mutation 均檢查 `response.result`；失敗顯示後端訊息並回傳 false，刪除交由共用 confirm flow 阻止成功 toast／刷新。 | `src/features/workout-log/composables/useWorkoutLog.ts:160`、`:176`、`:191` 與對應 spec |
| Workout History 搜尋競態 | Drawer 關閉後 pending debounce 仍可 fetch；重新開啟並清空舊 keyword 時又會同時觸發立即 fetch 與延遲 fetch。 | 關閉／重開先 cancel pending；只在 visible 時接受 keyword debounce，重設 keyword 的一次 watcher 明確略過。 | `src/features/workout-log/composables/useWorkoutHistorySelector.ts:29`、`:36`、`:48` 與對應 spec |
| Workout 計時／偏好邊界 | 瀏覽器拒絕 `localStorage` 會讓提醒偏好中斷；零、負數、`NaN`／Infinity 休息秒數可建立無效 interval；非法後端時長會蓋掉可推算的起訖時間。 | Storage 讀寫降級為記憶體偏好；休息秒數先驗證並正規化；時長只接受有限非負值，否則安全回推。 | `src/features/workout-log/composables/useRestAlertPreference.ts:7`、`useRestTimer.ts:41`、`workoutDuration.ts:8` 與對應 specs |
| Workout 日期／fetch ownership | 自訂日期 picker 同時 emit range update 與 search，View 的 range handler 又自行 fetch，造成每次選日期打兩次 API；過去週次初次開啟仍保留今天，行動版快速新增可能寫到錯日。 | Toolbar 日期變更只發布 range，由 page flow 作唯一 fetch owner；週預選改為「今天若在錨點週內則今天，否則週一」。 | `src/features/workout-log/components/WorkoutLogToolbar.vue:56`、`WorkoutLogWeekly.vue:15` 與對應 specs |
| Workout 鍵盤／可及性 | 週日期、訓練卡片、動作項目等可點擊 `div` 無鍵盤操作；搜尋、日期、Session set、rest timer、close/delete/FAB 等控制缺用途名稱或關聯。 | 改用原生 button 或補 `role/tabindex` 與 Enter/Space；加入動態 `aria-label`、`aria-pressed`、`aria-expanded/controls`、timer 語意及 label/input 關聯。 | `src/features/workout-log/components/WorkoutLogWeekly.vue:117`、`WorkoutLogCard.vue:13`、`ExerciseSelectorDrawer.vue:177`、`session/SessionBasicInfo.vue:52`、`views/WorkoutLogView.vue:91` 與對應 specs |
| Body Metric | 取消刪除或刪除失敗仍刷新 latest，產生無必要請求與 loading 閃動。 | 依 `deleteMetric` 的 boolean 結果，只在確實刪除成功後刷新摘要。 | `src/features/body-metric/composables/useBodyMetricPage.ts:77` 與對應 spec |
| Body Metric 零值顯示 | 歷史列表以 truthy 判斷體脂與 TDEE，合法的 `0` 會被當成缺值而隱藏，導致紀錄與 API 回傳不一致。 | 改以 `!= null` 區分零值與缺值，並加入零體脂／零 TDEE regression case。 | `src/features/body-metric/components/BodyMetricHistoryList.vue:30`、`:36` 與對應 spec |
| Body Metric 日期／表單可及性 | 前後區間／前後日 icon buttons、日期 picker、四個量測欄位及新增 FAB 缺 accessible name；重複的視覺日期 overlay 也會被輔助技術重複讀取。 | 補 `type`／用途化 `aria-label`，視覺 overlay 設 `aria-hidden`；表單 loading gate 由測試確認不會程式化送出。 | `src/features/body-metric/components/BodyMetricChartToolbar.vue:113`、`BodyMetricFormDialog.vue:120`、`BodyMetricSummary.vue:125`、`src/features/body-metric/views/BodyMetricView.vue:50` 與對應 specs |
| User Profile | 個人資料儲存按鈕雖有 disabled，Composable 仍可被重複呼叫並送出兩次 PATCH。 | `updateProfile` 入口以 `isSavingProfile` 防重入，讓 View 與其他 consumer 共用同一安全契約。 | `src/features/user/composables/useUserProfile.ts:74` 與對應 spec |
| User Module | 快速重複申請會多開確認框／送出重複 POST；以右上角關閉確認框還會被誤報為 API 失敗。 | 新增 `applyingModuleCode` 鎖定整段確認與請求流程，按鈕同步 disabled；`cancel`、`close` 均視為使用者取消，不顯示錯誤。 | `src/features/user/composables/useUserModule.ts:33`、`components/UserModuleSquare.vue:66` 與對應 spec |
| User 搜尋捷徑 | 儲存與恢復預設可互相重入，導致最後寫入結果取決於 response 順序。 | 兩個寫入入口共用 `isSaving` 鎖，避免同一份 preferences 同時 PATCH。 | `src/features/user/composables/useDietSearchKeywordsEditor.ts:58`、`:87` 與對應 spec |
| Auth 可及性 | Register 與重發驗證信頁的視覺 label 沒有 `for`，輸入框也缺 `id/name`，螢幕閱讀器無法可靠建立欄位關係，點擊標籤亦無法聚焦。 | 為帳號、Email、密碼、確認密碼加入唯一 `for/id/name`，Email 補 `autocomplete`；View specs 驗證每組關聯。 | `src/features/auth/views/RegisterView.vue:72`、`ResendVerificationView.vue:55` 與對應 specs |
| Exercise Library 可及性／編輯隔離 | 排序 icon button 與新增 FAB 沒有 accessible name；`openEdit` 直接保存列表物件參照，外部 consumer 若改動會污染尚未儲存的列表資料。 | icon-only buttons 補 `type`／`aria-label`，部位 chips 補 `type=button`；編輯狀態改存 shallow copy，spec 驗證原資料不被暫存編輯污染。 | `src/features/exercise-library/components/ExerciseListToolbar.vue:139`、`views/ExerciseLibraryView.vue:102`、`composables/useExerciseList.ts:92` |
| 日期工具 | `Date` 會把 `2026-02-31` 自動 rollover 成 3 月，且 `24:00`／`09:60` 可能被轉成可比較數字，造成補登紀錄落在錯誤日期。 | 建構後逐欄 round-trip 驗證曆日，並拒絕超界時分；`addDaysToYmd` 對無效曆日維持原值。 | `src/core/utils/date.ts:117`、`:140`、`:163` 與 `date.spec.ts` |
| Theme persistence | 舊版或被竄改的 persisted theme 可把任意字串加入 `<html>` class，導致主題狀態與樣式不可預期。 | Theme state 限縮為 `light \| dark`，hydrate 後將非法值正規化為 `light`，DOM 只套用允許的 class。 | `src/stores/theme.ts:3`、`:35` 與 `theme.spec.ts` |
| Note reader persistence／數值 | `0.025rem` 浮點運算會留下 `1.1500000000000001`；舊 `fontSizeKey` 因不是現有 Pinia state，`afterHydrate` 無法讀到而遷移失效。 | 步進結果固定三位小數並拒絕非有限數；改在 persistence serializer 反序列化時正規化舊／新資料，只寫回 `fontSizeRem`。 | `src/features/note/constants/noteReaderFont.ts:21`、`src/features/note/stores/noteReader.ts:9` 與對應 specs |
| Note 路由／競態 | 公開詳情與編輯頁以寬鬆 `Number(...)` 解析 ID，會對 `abc`、負數或小數打出無效 API；重疊讀取會在第一個 response 回來時提早關閉 loading。 | 私人／公開／編輯流程共用嚴格正整數 parser；讀取改用 pending counter，頁面仍以 sequence 保證 latest-wins 與 unmount 後不更新。 | `src/features/note/utils/noteRouteParam.ts:6`、`composables/useNote.ts:20`、`usePublicNoteDetailPageFlow.ts:32` 與對應 specs |
| Note mutation | `createNote`／`updateNote`／`deleteNote` 可由程式化 consumer 重複觸發，且 API `result: false` 仍會顯示建立／更新成功。 | Composable mutation 入口共用 `isSaving` 防重入；只有 `result: true` 才回傳資料與顯示成功。 | `src/features/note/composables/useNote.ts:37`、`:53`、`:69` 與 `useNote.spec.ts` |
| 共用刪除確認 | Element Plus 確認框以右上角關閉時回傳 `close`，原流程只忽略 `cancel`，會把正常關閉誤報成刪除失敗。 | `confirmAndDelete` 將 `cancel`、`close` 都視為取消，所有使用它的 Feature 一併受保護。 | `src/core/ui/confirmDelete.ts:50` 與 `confirmDelete.spec.ts` |
| Note／TOC 可及性 | Note 卡片只能滑鼠開啟，刪除、側欄與 FAB icon buttons 缺明確名稱；TOC 標題使用無 `href` 的 `<a>`，鍵盤無法可靠操作。 | 卡片補 `role`／`tabindex`／Enter／Space，所有 icon actions 補 `type`／`aria-label`；TOC 標題改為原生 button，封面 alt 使用筆記標題。 | `src/features/note/components/NoteCard.vue:19`、`NoteDetailSidebar.vue`、`src/components/Base/BaseTocList.vue:35` 與對應 specs |
| Vditor editor 邊界 | 非有限高度會形成 `NaNpx`；`destroy()` 拋錯時 instance 不會清成 null。 | 非有限高度回復 1000px；destroy cleanup 改在 `finally` 清 instance，保留警告但不讓卸載流程中斷。 | `src/features/note/components/VditorEditor.vue:85`、`:212` 與 `VditorEditor.spec.ts` |
| Base 元件可及性／事件 | 多個跨 Feature icon actions 缺 `type`／accessible name，搜尋框缺 label；BaseFormDialog 宣告 `cancel` 但取消按鈕從未 emit。 | 搜尋、清除、grid/list、edit/delete actions 補語意與名稱；FormDialog 取消同時 emit `cancel` 與關閉 v-model。 | `src/components/Base/BaseListToolbar.vue`、`BaseCardActions.vue`、`BaseListActions.vue`、`BaseFormDialog.vue` 與對應 specs |
| Analytics 日期區間 | 以本地午夜毫秒差計算曆日會受 DST 影響，且反向／不存在日期可能被當成合法區間送往 API。 | 改以嚴格 `YYYY-MM-DD` round-trip 驗證及 UTC 曆日差計算；只允許 1～365 天。 | `src/features/analytics/utils/analyticsDateRange.ts:10`、`:18` 與對應 spec |
| Analytics 體重趨勢 | 同一天同時有實測與推估值時原本被算成兩個資料點，只有一天資料也會誤顯示「趨勢圖」。 | 改按 X 軸不同日期計數；同日兩條 series 只算一個有效趨勢點，延伸日期仍可正常納入。 | `src/features/analytics/utils/insightsChartOptions.ts:584` 與對應 spec |
| Analytics 健身摘要 key | 部位名稱若含 `::`，parser 取第一個分隔符會把剩餘名稱當作 exercise id，選取狀態失效。 | 改取最後一個分隔符，使任意部位名稱與數字 id 可正確 round-trip。 | `src/features/analytics/utils/workoutSummarySelectionKey.ts:7` 與對應 spec |
| Analytics 初始分頁 | 沒有 Workout、只有 Diet Module 時，View 會自動切到飲食分頁，但 watcher 建立得較晚，錯過第一次 tab 變更而不載入資料。 | tab 載入 watcher 加上 `immediate`，自動選出的第一個可用分頁會立即 fetch；已開通 Workout 時仍由其 composable 掛載載入。 | `src/features/analytics/views/AnalyticsView.vue:101`、`:111` 與 `AnalyticsView.spec.ts` |
| Analytics 圖表順序 | 飲食每日趨勢直接 `reverse()`，只有後端固定倒序時正確；升序或混合回應會讓折線與起迄標示錯亂。 | 明確依 `target_date` 由早到晚排序，不依賴 API 陣列順序。 | `src/features/analytics/components/diet/DietAnalyticsChart.vue:105` 與對應 spec |
| Analytics 表單／月曆可及性 | 三種分析 toolbar 的日期 picker／健身篩選缺用途名稱；月曆按鈕只有日號與營養數字，無法辨識完整日期及紀錄狀態。 | 日期、select、重量門檻補 `aria-label` 並隱藏重複裝飾文字；月曆每格加入完整日期與有／無紀錄名稱。 | `src/features/analytics/components/workout/WorkoutAnalyticsToolbar.vue:70`、`DietAnalyticsMonthCalendar.vue:147` 與對應 specs |
| 共用圓餅圖單位 | `BaseDonutChart` tooltip 固定加上 `kcal`，財務報表的收入／支出金額也被錯誤顯示成熱量。 | 新增 typed `valueFormatter` 契約；飲食 consumer 沿用 kcal 預設，Finance Report 明確傳入貨幣 formatter。 | `src/components/Base/BaseDonutChart.vue:5`、`:79`、`src/features/finance/views/FinanceReportView.vue:165` 與 `BaseDonutChart.spec.ts` |
| 共用 Logo 替代文字 | 品牌圖片 alt 只有泛稱 `Logo`，離開視覺文字脈絡時無法辨識品牌。 | 改為實際品牌名 `KAI.STUDIO`，首頁連結的 accessible name 與視覺品牌一致。 | `src/components/Base/BaseLogo.vue:8` 與 `BaseLogo.spec.ts` |
| 全站導覽／Layout 可及性 | 桌面下拉群組使用不可聚焦的 `span`；帳戶、手機與後台選單按鈕缺 accessible name，展開狀態也沒有和控制目標關聯；主題切換只有圖像。 | 下拉觸發器改為原生 button；各選單補 `type`、動態 `aria-label`、`aria-expanded`、`aria-controls`／目標 id，主題 checkbox 依目前模式說明切換結果。 | `src/components/Layout/HeaderDesktop.vue:55`、`TheHeader.vue`（手機版選單）、`src/components/ThemeToggle/ThemeToggle.vue:7`、`src/layouts/AdminLayout.vue:28` 與對應 specs |
| Finance Budget／Category／Goal 防重入 | 三種表單的 page flow 只有 loading 顯示，程式化或極快重複送出仍會各呼叫兩次 mutation；Goal「結束封存」也能重複 PATCH。 | 三個 submit 入口以 `isSubmitting` 防重入；封存以 `archivingGoalId` 鎖定並把 loading／disabled 傳給 GoalCard，完成或失敗皆於 `finally` 釋放。 | `src/features/finance/composables/useFinanceBudgetPageFlow.ts:50`、`useFinanceCategoryPageFlow.ts:52`、`useFinanceGoalPageFlow.ts:62`、`:86` 與對應 specs |
| Finance 聚合資料競態 | Dashboard 與 Goal 綁定清單的重疊請求沒有順序保護，較舊 response 可覆蓋最新資料；舊請求還會提早清除 Dashboard loading 或顯示已過期錯誤。 | 兩條讀取加入 generation latest-wins；只有最新請求可寫 state、顯示錯誤及控制 loading。 | `src/features/finance/composables/useFinanceDashboard.ts:14`、`useFinanceGoals.ts:30` 與對應 specs |
| Finance 分類刪除確認錯誤 | 分類刪除將確認框所有 rejection 都當成取消，非 `cancel/close` 的 runtime error 會被靜默吞掉。 | 只忽略 Element Plus 的 `cancel`／`close`，其他錯誤交由 composable feedback 顯示「刪除確認失敗」。 | `src/features/finance/composables/useFinanceCategoryPageFlow.ts:76` 與對應 spec |
| Finance 隱私遮罩不完整 | 開啟「隱藏金額」後，Goal／Budget／交易列表、Dashboard 帳戶與預算、帳戶分割／封存對話框及報表圖表仍會顯示真實金額。 | 所有金額 consumer 統一通過 `useFinancePrivacy().maskAmount`，包含 Donut center/value 與 trend y-axis／tooltip formatter；View regression specs 驗證不可從文字或圖表 props 洩漏。 | `src/features/finance/components/GoalCard.vue:16`、`BudgetCard.vue:15`、`dashboard/DashboardAccountRow.vue:10`、`src/features/finance/views/FinanceReportView.vue:55`、`FinanceAccountView.vue:204` 與對應 specs |
| Finance 交易表單帳戶選取 | 只有一個可記帳帳戶時，immediate edit watcher 會在自動選取後又把 `account_id` 重設為 `0`；轉帳也允許空白或選擇同一帳戶。 | `resetForm` 重設後重新套用唯一帳戶，並新增 `transfer_account_id` validator，要求有效且不同的轉入帳戶。 | `src/features/finance/components/TransactionFormDialog.vue:90`、`:152`、`:200` 與對應 spec |
| Finance 金額負號位置 | `$` 負數原本顯示 `$-1,234`，與其他財務畫面採用的 `-$1,234` 不一致。 | 共用 formatter 將負號置於貨幣符號前，所有 Finance consumers 一致受保護。 | `src/features/finance/utils/formatFinanceAmount.ts:38` 與對應 spec |
| Finance 操作可及性／loading gate | Category icon actions、Dashboard 子帳展開、日期／篩選器、optional fields 與各頁 FAB 缺 accessible name 或展開關聯；Category form loading 仍可程式化 confirm。 | 補 `type`、`aria-label`、`aria-expanded`、`aria-controls`、裝飾層 `aria-hidden`，並讓 submit handler 自身檢查 loading，而非只依賴 disabled UI。 | `src/features/finance/components/CategoryRow.vue:68`、`dashboard/DashboardAccountRow.vue:46`、`TransactionFormDialog.vue:400`、`src/features/finance/views/FinanceTransactionView.vue:42`、`CategoryFormDialog.vue:84` 與對應 specs |

## 優先補測順序

1. `App.vue`／`main.ts`：bootstrap、plugin 註冊、persisted session 同步、auth handlers 與頂層組裝。

需要真實後端、Cloudflare Turnstile 或瀏覽器視覺證據的情境不以單元測試假裝完成；先以 mock 驗證前端契約，並在 review checkpoint 保留整合驗證缺口。
