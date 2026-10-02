# 前端專案圖譜索引

所有圖都用 Mermaid 撰寫，GitHub 與多數 Markdown 預覽器可直接渲染。對應後端 repo（`fatkai-api`）的 `docs/diagrams/`，兩邊的層級編號刻意一致，方便對照。

| 層級 | 內容 | 產生方式 | 狀態 |
|---|---|---|---|
| 0 | [系統全貌](./00-system-context.md)：脈絡圖、瀏覽器內容器圖、啟動順序、建置與環境 | 手畫，依 `main.ts`、`vite.config.ts`、各 store | 完成 |
| 1 | [程式分層與依賴規則](./01-layered-architecture.md)：資料流、目錄分層、feature 結構、列表頁流程、自動匯入 | 手畫，依 `AGENTS.md` 與實際目錄 | 完成 |
| 2 | [路由地圖與守衛決策](./02-routes-and-guards.md)：路由樹、各路由存取條件、守衛檢查順序、登入後導向 | 手畫，依 `routes.ts` 與 `navigationGuard.ts` | 完成 |
| 3 | [依賴關係圖與規則檢查](./dependencies/README.md)：分層依賴、feature 依賴、規則檢查、循環依賴 | 自動產生：`npm run diagrams:deps` | 完成 |
| 4 | 各功能流程（序列圖、狀態圖、流程圖）：[admin](./features/admin.md)、[analytics](./features/analytics.md)、[auth](./features/auth.md)、[body-metric](./features/body-metric.md)、[chat](./features/chat.md)、[date-invite](./features/date-invite.md)、[diet-log](./features/diet-log.md)、[exercise-library](./features/exercise-library.md)、[file](./features/file.md)、[finance](./features/finance.md)、[food-library](./features/food-library.md)、[home](./features/home.md)、[image-transform](./features/image-transform.md)、[life-calculator](./features/life-calculator.md)、[note](./features/note.md)、[notification](./features/notification.md)、[onboarding](./features/onboarding.md)、[user](./features/user.md)、[workout-log](./features/workout-log.md) | 手畫，逐 feature 讀程式碼；每份文末有「觀察」與「待確認」 | 完成（19/19，對應 `src/features/` 全部目錄） |
| 5 | [橫切關注點](./05-cross-cutting.md)：登入、換證、錯誤回饋、離線三態、背景同步、WebSocket 與推播、前端專屬防護 | 手畫，依實際程式碼 | 完成 |
| 6 | [本機鏡像機制](./06-local-mirror.md)：列的同步狀態、推送結果、版本憑證、分頁游標拉取、目錄型鏡像、手動同步 | 手畫，依 `offline/` 與 body-metric 參考實作 | 完成 |

## 維護原則

- 自動產生的檔案開頭有註解標示，**不要手改**，請重跑 `npm run diagrams:deps`。
- 手畫的圖每份開頭都列出來源檔案，文末有「觀察」與「待確認」；程式碼大改時回頭對照來源檔案更新。
- 圖只回答「長什麼樣」；「為什麼這樣設計」請看 `AGENTS.md`、`docs/decisions/known-design-decisions.md` 與離線相關設計文件（`docs/local-mirror-sync-design.md`、`docs/offline-sync-status.md`）。
- 依賴圖只看得到明確寫出的 import；`unplugin-auto-import` 與 `unplugin-vue-components` 注入的符號不在其中。

## 與後端圖譜的對照

| 主題 | 前端 | 後端（`fatkai-api/docs/diagrams/`） |
|---|---|---|
| 系統全貌 | `00-system-context.md` | `00-system-context.md` |
| 分層規則 | `01-layered-architecture.md` | `01-layered-architecture.md` |
| 認證撤銷、換證 | `05-cross-cutting.md` §1、§2 | `05-cross-cutting.md`、`features/auth.md` |
| 離線同步 | `05-cross-cutting.md` §4、§5；資料列層級見 `06-local-mirror.md` | `05-cross-cutting.md`（離線同步） |
| 即時推播 | `05-cross-cutting.md` §6 | `05-cross-cutting.md`、`features/chat.md`、`features/notification.md` |
