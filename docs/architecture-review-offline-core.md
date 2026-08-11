# 架構檢視：core/offline 與 PWA 離線同步檔案組織

**日期**：2026-08-11
**狀態**：候選問題已確認，尚未動工，下次繼續前先讀這份文件
**背景**：使用者反映「請 AI 寫完離線同步後沒有再逐檔檢視，現在回頭看 `core/` 跟一堆離線相關檔案覺得陌生、風格跑掉」。這份文件是那次針對性 code review 的結論，範圍限定在檔案組織與職責邊界，不含功能性 bug。
**參考文件**：`docs/offline-sync-status.md`（各模組現況）、`docs/local-mirror-sync-design.md`（Local Mirror 設計）、`AGENTS.md`（`core/` 應為「純基礎設施，不含業務語意」的規則）。

## 結論先講

比對 `v0.18.0 → HEAD` 的 `src/core` diff（50 個檔案、+4298 行，PWA 離線同步自 commit `e894b23` 起導入），**`core/` 資料夾本身的切分沒有壞味道**——`core/offline/`、`core/seo/`、`core/navigation/` 都是單一職責的小檔案，且 `core/seo/` 其實是同期無關的 SEO 工作（路由層級 SEO meta 同步），不是離線同步造成的。

真正的問題有三個，且互為因果，根源都是同一個刻意決策：把已驗證過的 `features/body-metric/offline/` 樣板逐模組複製（見 `docs/offline-sync-status.md` §4.1：「作為其餘模組的範本，`offline/` 結構是後續模組的複製對象」）。複製到第 6、7 份之後，維護代價開始外顯——這正是使用者「檔案零散、風格陌生」這個直覺對應到的具體位置。

---

## 候選 A：`syncOrchestrator.ts` 跨過職責邊界直接伸手進 6 個 feature（建議優先處理）

**檔案**：
`src/core/offline/syncOrchestrator.ts`
→ `features/{body-metric,food-library,exercise-library,diet-log,workout-log,finance}/offline/{pullSync,pushQueue}.ts`（共 11 個 runtime import）

**問題**：
`syncOrchestrator.ts` 住在 `core/offline/`，但它的實作就是「把 6 個 feature 的 push/pull 函式全部 import 進來、塞進一張 `MODULE_SYNC_TABLE`」。這正是 `core/offline/db.ts` 自己的註解說「type-only import 是 core 對 feature 唯一允許的反向依賴」所禁止的事——這裡是完整的 runtime import，不是型別。這是「core 資料夾接收了很多不屬於它的東西」這個感覺最精確的落點。

**建議做法**：
把現有的 `ModuleSyncEntry` 型別（形狀已經對）從「core 硬編碼一張表」改成「各 feature 在自己的 `routes.ts` 或 `index.ts` 呼叫 core 暴露的 `registerModuleSync(code, entry)`」。`syncOrchestrator.ts` 本體縮成 `register()` + `checkAndSyncAllModules()` 兩個函式，不再有任何 feature 的具名 import。

**改動範圍**：小。只動 import/接線方式，不動任何離線同步的業務邏輯（push/pull 順序、PWA-only 判斷、伺服器不可用降級都不用碰）。建議**最先做**，做完之後 B、C 的共用函式才有一個乾淨的地方可以放，而不是繼續往一個已經在跟 6 個 feature 打架的資料夾裡疊檔案。

---

## 候選 B：六份幾乎一樣的 `mirrorRepository.ts`

**檔案**：
`features/body-metric/offline/mirrorRepository.ts`（130 行）、`diet-log`（128 行）、`workout-log`（101 行）、`food-library`（90 行）、`exercise-library`（93 行）
`features/finance/offline/{account,category,budget,goal,transaction}Repository.ts`（5 份）

**問題**：
每份都是同一組 9 個函式：`createDraft` / `updateDraft` / `deleteDraft` / `listMirrorRecords` / `listPending` / `removeRecord` / `setDraftStatus` / `markSynced` / `upsertFromServer`，只差 Dexie table 跟 record 型別。刪掉其中任一份，複雜度不會消失，會在其餘 9 份原地重現——這是典型的「介面複雜度 ≈ 實作複雜度」的重複模組。

commit `6de98ec`（修復同步時機競態與本地優先讀寫遺漏）、`16d484c`（修復深度 code review 找到的 6 個問題）都是同一個邏輯錯誤要跨多個模組分別修的實例，證明目前這種複製貼上模式已經開始付出真實的維護代價。

**建議做法**：
在 `core/offline/` 新增 `createMirrorRepository<T>(table)` 工廠函式，回傳這 9 個函式。各 feature 只留下真正不同的部分（例如 body-metric 的 BMR 欄位推導、workout-log 的 `sets` 整包覆寫語意）。

**⚠ 與既有決策的關係**：這跟 `docs/offline-sync-status.md` §4.1「body-metric/offline/ 結構是後續模組的複製對象」這個刻意決策有出入，但值得重新評估——當初是複製 1 份到 2 份的權宜之計，現在已經滾到 10 份近乎相同的副本，每次修 bug 都要人工逐一比對是否漏掉某一份。

---

## 候選 C：八份幾乎一樣的 `useXxxSync.ts` composable

**檔案**：
`features/finance/composables/useFinance{Account,Budget,Category,Goal,Transaction}Sync.ts`（88~102 行 × 5）
`features/{body-metric,diet-log,workout-log}/composables/useXxxSync.ts`（138~167 行 × 3）

**問題**：
逐行比對 `useFinanceAccountSync.ts` 與 `useFinanceBudgetSync.ts` 幾乎完全相同——連內部變數名、`try/catch` 結構、JSDoc 措辭都一樣，只有 repository/push/pull 函式與 record 型別不同。8 個檔案回傳的介面（`isOnline` / `shouldUseOnlinePath` / `isSyncing` / `drafts` / `pendingCount` / `refreshDrafts` / `syncNow` / `retryBlocked`）完全一致，代表這其實是同一個模組被複製了 8 次。

**建議做法**：
抽出共用 `useMirrorSync(config)`，`config` 只帶 `{ listPending, setStatus, pushAllPending, syncFromServer, shouldUseOnlinePath }`。8 個檔案縮成 8 個幾行的 config 呼叫。

**與候選 B 的關係**：本質是同一個根因（範本複製）在不同層的延伸，建議合併規劃、分兩個 PR 落地（先 repository 層再 composable 層），避免單一 PR 改動面過大。

---

## 建議順序

1. **A** — 改動最小、風險最低，先把 `core/offline/` 收斂成一個乾淨的職責邊界。
2. **B** — repository 層工廠函式，B 做完後 C 的 config 物件會更薄（因為底層 repository 呼叫已經統一）。
3. **C** — composable 層工廠函式。

## 下一步（續接點）

尚未開始任何實作。下次要繼續時，先確認要不要照上面順序（A → B → C）進 Plan Mode，或使用者想先挑其中一個深入設計。原始的視覺化報告（含 before/after 圖示）產生於 2026-08-11，存在 `/tmp/architecture-review-20260811.html`，是暫存檔、不在 repo 裡，這份 docs 文件內容已經涵蓋其結論，遺失也不影響繼續。
