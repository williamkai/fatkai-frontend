# home 功能流程

來源檔案：

- `src/features/home/routes.ts`
- `src/features/home/composables/useHomeHubSections.ts`
- `src/features/home/composables/useSiteGuide.ts`
- `src/features/home/composables/useGuidePageFlow.ts`
- `src/features/home/views/HomeView.vue`（全文）、`HubView.vue`、`GuideView.vue`（僅檔案清單）
- `src/features/home/data/guideModules.ts`、`insightTours.ts`（開頭與型別）
- `src/features/note/composables/usePublicGuideNotes.ts`（引用）
- `src/composables/useSiteFeatureMenu.ts`、`src/composables/useMenuGroups.ts`（僅被引用處）
- `README.md`

## 概觀

公開入口與說明：首頁、功能總覽（Hub）、關於、公開文章、新手指南。**不需登入**，全部在 MainLayout 下。`home` 沒有 `api/`：資料是靜態內容（`data/`）加上 `note` feature 的公開導覽／文章 API。

| 路徑                                                                                | name               | 元件                                         | 說明                                                     |
| ----------------------------------------------------------------------------------- | ------------------ | -------------------------------------------- | -------------------------------------------------------- |
| `/`                                                                                 | `home`             | `HomeView`                                   | 品牌歡迎頁，登入與否都顯示                               |
| `/hub`                                                                              | `hub`              | `HubView`                                    | 功能入口（依登入／權限分組）                             |
| `/about`                                                                            | `about`            | `AboutView`                                  | 關於                                                     |
| `/articles`                                                                         | `PublicNoteList`   | `note` 的 `PublicNoteListView`               | 公開文章列表                                             |
| `/articles/:id`                                                                     | `PublicNoteDetail` | `note` 的 `PublicNoteDetailView`             | 公開文章內容（含留言，見 [note 功能流程](./note.md) §5） |
| `/guide`                                                                            | `Guide`            | `GuideView`（Layout 容器）→ `GuideIntroView` | 新手上路與規範                                           |
| `/guide/diet`、`workout`、`body-metric`、`food-lib`、`exercise-lib`、`note`、`file` | `guide-*`          | `Guide*View`                                 | 各模組指南（寫死的頁面）                                 |

`/articles*` 的路由定義在 `home` 而元件在 `note`，所以 `home → note` 有 4 條 import（第 3 層）。

## 1. 首頁組成

`HomeView`：依序渲染 `HomeDomainMigrationNotice`（網域遷移公告）、`HomeHero`（依登入狀態切換文案與 CTA）、`HomeDataInsights`（數據洞察卡片）、`HomeModuleOverview`（模組總覽）、`HomePwaOffline`（PWA 離線說明）。背景是固定的模糊色塊，`aria-hidden`。
登入後的功能入口不在首頁，而在 `/hub`（`HomeView` 檔頭註解）。

## 2. 功能總覽 Hub

```mermaid
flowchart TB
    menu["useSiteFeatureMenu()<br/>（全站導覽選單樹，已依登入／權限過濾）"] --> hub["useHomeHubSections(links)"]
    hub --> g["groups：只取有 children 的分組<br/>依 HUB_GROUP_ORDER 排序"]
    hub --> f["flatLinks：不含 children 且不是 '/' 的葉項目（訪客看到的平面清單）"]
```

| 分組             | 順序                                                      |
| ---------------- | --------------------------------------------------------- |
| 紀錄             | 0                                                         |
| 資料庫           | 1                                                         |
| 筆記/文章        | 2                                                         |
| 理財             | 3                                                         |
| 其他未列出的分組 | `1000 + 原順序`（排在所有已設定分組之後，彼此維持原順序） |

- 這份排序**只影響 Hub 分頁**，不動 `useSiteFeatureMenu()`；Header 與 BottomTabBar 仍照原順序與分組。要調 Hub 順序改 `HUB_GROUP_ORDER`。
- 選單項目的可見性與路由守衛共用 `hasRequiredModules`（見[第 2 層](../02-routes-and-guards.md) §3），所以「選單看得到」與「進得去」是同一份邏輯。

## 3. 指南頁

```mermaid
flowchart TB
    gv["GuideView（容器）"] --> flow["useGuidePageFlow"]
    flow --> toc["useAppToc(getGuideScrollToc(route.path))<br/>selector: main h1, h2, h3，offsetTop 150"]
    flow --> scroll["scrollGuideEntry：<br/>有 hash 且找得到 → 平滑捲到錨點並 replaceState<br/>否則 instant 捲到頂端"]
    flow --> watchp["watch route.path：換篇別 → activeIndex 重置、重新捲動、手動派發 scroll 事件"]
    flow --> jump["handleJump(item)：不同篇 → router.push({ path, hash })<br/>同篇有 hash → 平滑捲到錨點<br/>同篇無 hash → 回頂端"]
```

- 錨點用 `decodeURIComponent` 解碼；解碼失敗只 `console.warn`，不拋錯（`findHashTarget`）。
- 目錄資料與模組說明集中在 `data/guideModules.ts`：每個模組有 `routePath`（前端尚未掛路由時為 `null`）、摘要、要點、分類（`records` 開始紀錄／`libraries` 建立自己的資料／`other` 其他工具）、可選的寫死指南頁 `guideLink`。`GUIDE_MODULES` 由 `SystemModuleCode` 自動產生；未補的模組使用預設摘要「這個模組的導覽介紹還在撰寫中。」。
- 後端也可提供導覽文章（`GET /v1/notes/public/guides?type=`，由 `note` 的 `usePublicGuideNotes` 載入）；寫死頁面是備援。

### 模組 CTA

`useSiteGuideModuleCta().getModuleCta(moduleCode, routePath)` 決定指南卡片的按鈕：

```mermaid
flowchart TB
    s["getModuleCta"] --> r{"routePath 為 null？"}
    r -- 是 --> pl["planned：『規劃中』（無連結）"]
    r -- 否 --> u{"已登入？"}
    u -- 否 --> lg["login：『登入後至模組廣場申請』→ /login"]
    u -- 是 --> h{"管理員 或 有此模組？"}
    h -- 是 --> en["enter：『進入功能』→ routePath"]
    h -- 否 --> ap["apply：『前往模組廣場申請』→ /user/profile?tab=modules"]
```

- `apply` 連到的就是 [user 功能流程](./user.md) §5 的模組廣場分頁。

## 4. 數據洞察導覽

`data/insightTours.ts` 定義首頁「數據洞察」卡片（`DataInsight`）：問題文案、圖示、若干 `InsightTourStep`（截圖、標題、說明；沒有截圖時彈窗顯示「截圖準備中」佔位）。

```mermaid
flowchart TB
    c["點擊卡片 → HomeInsightTourDialog（多步驟）"] --> last["最後一步"]
    last --> g{"卡片有 guideType（跨模組情境主題）？"}
    g -- 是 --> load["loadGuideNotes(guideType)"]
    load -- "有文章" --> jump["轉跳該公開文章"]
    load -- "沒有或失敗" --> fb{"有 guideRoute（寫死指南頁）？"}
    g -- 否 --> fb
    fb -- 是 --> gr["轉跳寫死指南頁"]
    fb -- 否 --> wip["顯示『完整指南撰寫中』"]
```

> 導覽彈窗內「有文章就轉跳、否則備援」的細節是依 `insightTours.ts` 檔頭註解整理，`HomeInsightTourDialog.vue` 未讀。

## 觀察

- `home` 是前端中**最像內容網站**的 feature：沒有 API、沒有 store，核心是靜態資料與導覽樹；因此圖片與文案修改不需要動 composable。
- Hub 分組順序、指南模組清單、洞察卡片三份資料分別寫在 `useHomeHubSections.ts`、`guideModules.ts`、`insightTours.ts`，加入新模組時需要同時檢查三處（`SystemModuleCode` 新增時 `GUIDE_MODULES` 會自動出現，但 `GUIDE_MODULE_ICONS` 是 `Record<SystemModuleCode, string>`，缺漏會在型別檢查時被抓到）。
- `FINANCE` 的指南圖示暫沿用 `FILES` 圖示（註解：待補專屬圖示）。

## 待確認

- `HomeHero`、`HomeDataInsights`、`HomeModuleOverview`、`HomePwaOffline`、`HomeDomainMigrationNotice`、`HomeInsightTourDialog`、`HomeHub`、`GuideHubPanel`、`AboutView`（343 行）的畫面行為未讀。
- `HomeDomainMigrationNotice` 的顯示條件與是否使用 `localStorage` 記住關閉狀態，我只 grep 過 `api|request|localStorage|sessionStorage` 且無命中，仍未讀全文。
- `useGuideNavigation.ts` 的內容未讀（53 行）。
- `useSiteFeatureMenu`、`useMenuGroups` 與 `config/navigation/menuConfig.ts` 的選單來源本層未涵蓋。
