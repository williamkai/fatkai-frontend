# 本地鏡像同步設計

本頁記錄現行 Local Mirror 的設計理由，合併原 v0 pilot 與中英文討論。模組支援範圍、同步時機與已知限制見 [離線現況](offline-sync-status.md)，資料列與流程圖見 [本機鏡像機制](diagrams/06-local-mirror.md)。名詞依 [CONTEXT.md](../CONTEXT.md)，舊方案與實作歷程由 Git 歷史查閱。

## 一、資料責任與設計取捨

| 面向 | 決定與理由 |
| --- | --- |
| 雲端同步模組 | 伺服器是權威，裝置保留最終一致的 Local Mirror。既有 REST API 與個人資料情境適合此模式；採 CRDT 或讓裝置成為唯一權威會需要另一套合併架構。 |
| 本機限定模式 | Finance 已支援 Local-Only，資料只留在裝置；取得模組權限且使用者開啟同步後，才回填至伺服器。匯出／匯入備份尚未實作，規劃見 [local-only-backup](planning/local-only-backup.md)。 |
| 裝置範圍 | 背景同步與離線寫入限 PWA standalone。一般瀏覽器分頁走 API，避免讓暫時分頁持有一份使用者未預期的個人資料副本。 |
| 讀取與寫入分流 | `shouldReadLocalMirror` 決定讀取來源；`shouldUseOnlinePath` 決定寫入路徑，兩者分開。裝置讀取偏好有 `auto`／`local`／`cloud` 手動設定；它不會取消背景同步與離線寫入的 PWA 限制。 |
| 保存範圍 | 保留完整歷史，成功同步後仍留在鏡像；只有待送佇列或已瀏覽區間的快取無法支援完整離線瀏覽。暫無自動淘汰與時間窗，資料量形成實際問題時再評估。 |
| 本機識別 | 鏡像主鍵統一為 `clientUuid`，`serverId` 在首次推送前為 `null`。固定主鍵避免一筆紀錄在推送前後切換身分；API 寫入仍使用伺服器 id。 |
| 同步單位 | 依模組管理同步權限與偏好，避免逐筆選擇造成換裝置後難以解釋的資料缺漏。Workout Session 與 Sets 視為一個整包。 |
| 刪除 | 伺服器軟刪除，以 `deleted_at` tombstone 通知其他裝置；直接硬刪除會讓離線裝置無從得知資料已消失。 |
| 更新衝突 | 個人紀錄採 last-write-wins；同日 Body Metric 重複建立的 409 留待使用者處理。跨裝置合併 UI 只在實際需求出現時重評，細節見離線現況的衝突表。 |
| 拉取 | 每個資源使用同一支分頁 sync 端點處理首次與增量同步，逐頁寫入，畫面漸進更新；不另建首次同步 API，也不讓完整下載阻塞畫面。 |

## 二、儲存與同步責任

| 資料 | 責任與入口 |
| --- | --- |
| 鏡像表 | 單一 Dexie 實例在 `src/offline/storage/db.ts` 宣告 schema 與版本。各 feature 擁有 `offline/types.ts`、`mirrorRepository.ts`、`pullSync.ts`、`pushQueue.ts` 與 `registerSync.ts`，參考實作為 `src/features/body-metric/offline/`。 |
| 個人資料快取 | `src/offline/storage/profileSnapshotCache.ts` 儲存最後成功取得的個人資料供離線計算與設定頁顯示；它是唯讀快取，不是待送佇列，不支援離線修改後回寫個人資料。 |
| 同步與讀取偏好 | `src/stores/syncSettings.ts` 與 `src/stores/localMirrorPreference.ts` 保存裝置端偏好，不送給後端；模組權限仍由伺服器授權決定。 |
| 帳號隔離 | `src/offline/storage/localMirrorOwnership.ts` 處理鏡像 owner 與換帳號清理；Finance Local-Only 資料也受此清理影響。跨分頁殘餘取捨見 known-design §34。 |
| 排程與游標 | `src/offline/sync/syncOrchestrator.ts` 統一協調背景推送與拉取，`pullSyncCursor.ts` 處理分頁游標；時機、回看窗與伺服器不可用降級見離線現況 §三。 |

體態、飲食與健身紀錄的 `syncStatus` 為 `synced`、`pending_create`、`pending_update`、`pending_delete`、`conflict` 或 `blocked`。目錄型鏡像只使用適用的子集合；早期設計中的 `syncState: dirty` 並非現行欄位。

- 尚無 `serverId` 的紀錄可直接修改或移除本機待送內容；推送建立使用 `client_uuid` 保證冪等，網路中斷後重送不會重複建立。
- 推送成功後保留鏡像列；以本機 revision 保護推送期間的新編輯，避免舊回應覆蓋後來的修改。
- 拉取包含刪除標記，以 `(updated_at, id)` 做 keyset 分頁；整輪完成才推進游標。首次追趕與日常增量共用此流程。
- HTTP 403 是授權問題，不是斷線。`blocked`／`conflict` 的處理與重試界線依 [known-design §31、§42](decisions/known-design-decisions.md)；待刪除意圖須保留。

## 三、體態本機計算

實作與測試：`src/features/body-metric/offline/bmrCalculator.ts`、`bmrCalculator.spec.ts`。公式源自後端 `app/features/health/services/body_metric_service.py`；變更算法時需同時核對兩端。

```text
age = 紀錄日當天、以生日為界的整數歲
weight、height 先以 roundHalfUp 捨入至 2 位
bmr = roundHalfUp(10 × weight + 6.25 × height − 5 × age + 性別常數, 2)
性別常數：M 為 5，其餘非 null 值為 −161
活動係數：sedentary 1.2、light 1.375、moderate 1.55、active 1.725、very_active 1.9
tdee = multiplyRoundHalfUp(bmr, 活動係數, 2)
targetCalories = roundHalfUp(max(tdee + calorieOffset, bmr), 0)
```

缺少 `gender`、`birthday`、`height`、`activityLevel` 或 `calorieOffset` 時，三個計算結果皆為 `null`。年齡算法是前端移植假設，原實作註解尚未記錄與後端逐行對照；不得將本頁視為新增的跨端驗證證據。

## 四、飲食引用與兩階段推送

依 `src/features/diet-log/offline/types.ts` 與離線現況 §4.3，建立飲食草稿時就要記錄引用種類：

- **案例 A：挑選已快取的公開／私人食物**。草稿帶 `foodServerId`，`foodClientUuid` 為 `null`。直接用伺服器 id 建立 Diet Log，公開項目的 Fork 由後端處理，無須先同步食物本身。因此目錄鏡像必須包含公開庫與自己的私人項目。
- **案例 B：手打全新食物**。草稿帶 `foodClientUuid` 指向尚未推送的目錄草稿，`foodServerId` 為 `null`。先推送食物取得伺服器 id，再建立 Diet Log；兩階段順序不能顛倒。自訂食物沿用線上建立公開項目的語意，撞名時的私人 Fork 與欄位保留規則見離線現況 §4.2。

本機營養值是推送前的預覽；真正快照在後端處理 Diet Log 建立時產生，成功後以回應更新鏡像。Workout Log 的自訂動作也需先解析對應的伺服器 id。

## 五、維護界線

- 原 v0 的 `body_metric_drafts` 待送表已由 Dexie version 2 換成永久鏡像；維護 schema 時沿用 `db.ts` 的版本宣告，保留升級需要的歷史版本。
- 圖片附件、Note 離線、儲存上限與備份各有獨立需求，現行支援範圍以離線現況為準；本頁不保留舊 pilot 的實作順序。
- 新增資源先確認資料責任、引用依賴、授權與刪除語意，再接上共用推送／拉取機制；狀態與人工驗證續接只更新各自的現況文件。
