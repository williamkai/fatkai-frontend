# 離線與本地優先架構：現況總覽

**狀態**：體態、食物庫、動作庫、飲食與健身紀錄的 Local Mirror，以及記帳理財本機模式，皆已接上畫面。本頁維護現行行為與限制。
**對應後端**：`fatkai-api` 同一輪工作，本文件也一併記錄後端改動範圍（後端沒有對應的中文文件，紀錄集中在這裡）。
**相關文件**：[Local Mirror 設計](local-mirror-sync-design.md) 記錄資料責任、設計取捨、體態計算與飲食引用；舊方案與導入歷程由 Git 歷史查閱。

## 一、最初的要求是什麼

這輪工作的起點，是使用者想把 App 從「後端是唯一資料來源」演進成真正的 local-first PWA，理由有三個：

1. **隱私**——記帳理財這種敏感資料，有些使用者根本不想存到伺服器上。
2. **離線韌性**——網路不穩時應該要能降級成本機儲存，恢復連線後自動補同步。
3. **效能**——裝置上已經有的資料，不該每次都重打一次後端 API。

`BodyMetricLog` 之前已經做過一次完整的 Local Mirror 驗證（`src/features/body-metric/offline/`），這輪的要求是「把這套已驗證的模式推廣到其他模組，並且幫記帳理財做出一個真正新的『本機模式』」。原本規劃是先把各模組的底層機制串起來、最後才做畫面串接，實際進度已經超前——五個模組（體態/食物庫/動作庫/飲食紀錄/健身紀錄）加記帳理財，畫面全部都已經接上本地優先讀寫。

## 二、達成度總表

| 要求                                                       | 狀態                                  | 說明                                                                                                                                                  |
| ---------------------------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 食物庫／動作庫（Wiki 公開庫＋私人 Fork）離線讀寫           | 🟢 完成並已接上畫面                   | `useFoodLibraryPage.ts` / `useExerciseLibraryPage.ts` 透過 `useModuleSyncMode` 分流                                                                   |
| 飲食紀錄／健身紀錄離線讀寫，含 Fork 邏輯                   | 🟢 完成並已接上畫面                   | `useDietLog.ts` / `useDietLogManagerFlow.ts` / `useWorkoutLog.ts` 同上                                                                                |
| 記帳理財本機模式（隱私）                                   | 🟢 完成並已接上畫面                   | 三態控制，見 4.5                                                                                                                                      |
| 統計分析（本機計算）                                       | 🟢 完成                               | `analytics/offline/insightsCompute.ts` 等，逐函式對照後端 use case，本地優先裝置不必打 API                                                            |
| 體重趨勢（本機計算）                                       | 🟢 完成                               | `analytics/offline/weightTrendCompute.ts`，逐函式對照後端 `weight_trend.py`／`get_weight_trend.py`；只依賴體態鏡像，本地優先裝置不打 API              |
| 離線韌性（斷線降級、恢復後補同步）                         | 🟢 完成，**僅限 PWA standalone 裝置** | 全模組統一由 `syncOrchestrator.ts` + `useAppBootstrapSync.ts` 觸發；一般瀏覽器分頁斷線時直接讓 API 呼叫失敗顯示錯誤，不降級寫本地，見「三、架構總覽」 |
| 「網路正常但伺服器掛了」的降級（跟純粹斷線是兩種不同情境） | 🟢 完成，**僅限 PWA standalone 裝置** | `stores/serverAvailability.ts` 全站共用訊號，體態/飲食/健身三個模組的建立/更新/刪除一致處理，見「三、架構總覽」的「伺服器不可用降級」             |
| 效能（本機資料不重打 API）                                 | 🟢 完成                               | `shouldReadLocalMirror` 為真時，畫面一律讀 Dexie 本地鏡像，不打 API                                                                                   |
| 統一設定介面                                               | 🟢 完成                               | `SyncSettingsForm.vue` 涵蓋全部模組，記帳理財為三態控制                                                                                               |
| 線上限定模組（筆記、聊天室、約會邀請、圖片轉換、教練指導）           | ⚪ 刻意不做                           | 不註冊 `offline/registerSync.ts`、不進 `SyncSettingsForm.vue`；教練指導的現況與待辦見 `planning/fitness-coaching.md`                                                       |

**白話講**：這輪工作原本規劃的兩層式進度（底層先行、畫面後補）已經走完——五個雲端同步模組 + 記帳理財本機模式，畫面都已經是本地優先讀寫，行為跟改動前不再相同（差異見下方各模組小節）。

## 三、架構總覽

各模組共用同一套機制，差異只在資料形狀（見「四、各模組現況」）：

- **讀取分流**：`useModuleSyncMode(moduleCode)` 回傳 `shouldReadLocalMirror`——沒有模組權限、或（僅限 PWA standalone 裝置）使用者手動關閉同步時強制讀本地；已同步時才看裝置的全域讀取偏好（`useLocalMirrorPreference`）。畫面（views/composables）一律用這個旗標在「本地 Dexie 查詢」與「原本的線上 API」之間切換，兩條路徑並存、互不影響。`mode` 本身的三態判斷細節見下方獨立條目。
- **背景同步**：全站唯一自動觸發點是 `syncOrchestrator.ts::checkAndSyncAllModules()`，由 `useAppBootstrapSync.ts` 在 App 啟動、連線恢復、登入狀態由否轉是這三個時機各觸發一次；另有 **App 回前景**（`visibilitychange` 轉 visible，僅登入且 PWA standalone，兩次自動同步至少間隔 `FOREGROUND_SYNC_MIN_INTERVAL_MS` = 5 分鐘）與設定頁同步區的**全域「立即同步全部」按鈕**（`GlobalSyncButton.vue` → `useGlobalSync.ts`，僅 PWA 且已登入顯示，各模組頁／設定頁原有的「立即同步」全部保留）。`checkAndSyncAllModules()` 回傳 `{status: 'ok'|'skipped'|'unreachable', undelivered, failedModules}`：連不上伺服器回 `unreachable`、各模組 push 未送達筆數累加，全域按鈕據此提示（成功／連不上／部分未送達附筆數），不誤報成功（M-008）。流程是「先 push 本機待送出的草稿 → 打一次 `/v1/sync/status` checkpoint → 只對游標落後且使用者開啟同步的模組才 pull」。各模組頁面不再各自於 `onMounted` 重複觸發。**`MODULE_SYNC_TABLE` 六個模組（體態/飲食/健身/食物庫/動作庫/記帳）現在全部都有 `requiresPwaStandalone: true`**：非 PWA standalone 裝置一律整批跳過，完全不寫入本地 Dexie。
- **建立/更新/刪除的寫入路徑**（跟上面的「讀取分流」是不同的程式碼路徑，各自獨立）：體態/飲食/健身三個模組各自的 `useXxxSync.ts` 有一個獨立的 `shouldUseOnlinePath`，原本只看 `isOnline && isSyncEnabled`（斷線或關掉同步開關就直接寫本地 Dexie 草稿，跟 `useModuleSyncMode` 完全無關）。現在改成：**非 PWA standalone 裝置一律強制 `shouldUseOnlinePath = true`**，不管 `isOnline`/`isSyncEnabled` 是什麼值，一律嘗試打 API；真的斷線就讓 API 呼叫本身失敗、顯示錯誤，不 fallback 寫本地。**PWA standalone 裝置**：`shouldUseOnlinePath` 額外多看 `serverAvailabilityStore.isServerAvailable`（見下方「伺服器不可用降級」），三個模組的建立/更新/刪除（`useDietLog.ts`／`useWorkoutLog.ts`／`useBodyMetric.ts`）在線上直送失敗時，若判定是「連不上伺服器」（見下方），一律降級改寫本機草稿、跳「目前連不上伺服器，已先存在本機，恢復連線後自動同步」的警告，不再是單純顯示錯誤、資料哪裡都沒存到。記帳理財（Finance）不需要另外處理——它的建立/更新/刪除從一開始就只看 `useFinanceAccessMode().isLocalOnly`（即 `useModuleSyncMode` 的 `mode`），已經被下面這條規則涵蓋。
- **Pull sync 游標（`offline/sync/pullSyncCursor.ts::createPagedPullSync`）**：整輪成功才保存游標；第一頁以 `since = 已存游標 − 60 秒`（`PULL_SYNC_LOOKBACK_MS`）向後端查，第二頁起改用 `(updated_at, id)` keyset（`since`＋`after_id`，`page=1`，後端 known-design §60）；保存游標取 `max(舊游標, 本輪最大 updated_at)`，不因回看而倒退。回看是因為後端 `updated_at` 是交易開始時間，較早開始、較晚提交的寫入會帶比游標更舊的時間（後端 known-design §64，M-017）；因此每個子資源的 `applyItem` 必須以 id 冪等 upsert（含已刪除 tombstone），重複收到同一筆不會產生重複列。
- **伺服器不可用降級**（`stores/serverAvailability.ts`，2026-08-09 補上）：起因是「網路正常但伺服器暫時掛了（例如維護重啟）」這種情境過去沒有被正確處理——舊版只有體態紀錄有 `onNetworkDown` fallback，且只認 `AppError.status===0`（axios 完全沒收到回應），飲食/健身紀錄完全沒有這層 fallback，線上直送失敗就只顯示錯誤、資料不會落地在任何地方；就算落地了，畫面讀取（`shouldReadLocalMirror`）跟寫入（`shouldUseOnlinePath`）是兩條互不相干的判斷，寫入 fallback 成功也不保證畫面看得到剛寫入的本機資料。現在的設計：
  - `core/http/errors.ts::isServerUnreachable(error)` 統一判斷「連不上伺服器」：`status===0`（完全沒收到回應）或 `502/503/504`（閘道回報後端不可用，常見於後端行程掛掉但前面還有 reverse proxy／雲端平台閘道擋著的情況）。
  - **例外：503 `MODULE_UNAVAILABLE`（Admin 全域停用某模組，後端 ADR-0010）不算連不上伺服器**——伺服器是通的，只有該模組暫停服務，所以 `isServerUnreachable()` 會排除它（`isModuleUnavailable()`），不會讓整個 PWA 進入離線模式；各模組 pushQueue 遇到時保持草稿 pending 並往外拋，`syncOrchestrator` 以模組為單位 try/catch，只停該模組、其他模組照常同步，模組恢復後下一輪自動重送。
  - `stores/serverAvailability.ts` 是全站共用的單一訊號（Pinia store，不持久化），任一模組偵測到 `isServerUnreachable()` 就呼叫 `markServerUnavailable()`，讓其餘模組（不只是偵測到的那個）一起降級，不用各自也踩到一次失敗才反應過來。
  - 讀取分流（`useModuleSyncMode.ts` 的 `shouldReadLocalMirror`）與寫入路徑（各模組 `shouldUseOnlinePath`）都吃這個訊號：伺服器不可用時 PWA 裝置暫時強制讀本機鏡像，跟寫入 fallback 寫進去的本機草稿在畫面上是同一份資料，不會出現「寫進去但畫面沒變化」的落差。
  - 恢復：`syncOrchestrator.ts::checkAndSyncAllModules()` 只要打得通 `/v1/sync/status` checkpoint（不管業務 `result` 是什麼）就呼叫 `markServerAvailable()`；`useAppBootstrapSync.ts` 在偵測到降級時額外啟動一個 10 分鐘（`SERVER_RECOVERY_RETRY_INTERVAL_MS = 600000`）的背景重試迴圈（呼叫同一支 `checkAndSyncAllModules()`），打通的那一刻自動停止，不用使用者重新整理或手動按「立即同步」。
- **`useModuleSyncMode(moduleCode)` 的 `mode` 三態判斷**：非 PWA standalone 裝置只要有模組權限，`mode` 一律強制是 `synced`，完全不看 `syncSettingsStore` 的同步開關——本機儲存（Dexie）只有已安裝 PWA 才有正當理由持有，讓一般分頁切成本機模式只會讀到背景同步從未寫入過的空表，或讓既有伺服器資料在畫面上憑空消失——包括 Finance 在內，pull-sync（見下方「切換到同步時」段落）目前只在 `checkAndSyncAllModules()` 觸發時對 PWA standalone 裝置執行，非 PWA 分頁本來就碰不到。對應地，`SyncSettingsForm.vue`（`/user/profile` 設定頁）在非 PWA 分頁完全不顯示各模組的同步開關與「立即同步」按鈕，改顯示說明文字，避免使用者手動切換一個沒有作用、甚至會弄壞畫面的選項。
- **PWA Onboarding**：`features/onboarding/composables/useSyncPreferenceOnboarding.ts` 只詢問 4 個模組（體態/飲食/健身/記帳）要不要同步；食物庫／動作庫沒有使用者同步開關，永遠背景同步（公開 Wiki 目錄快取），不獨立詢問使用者（見該檔案 `ASKED_MODULES` 註解）。維持 `useIsPwaStandalone.ts` 開頭記載的架構原則：本機儲存只有 PWA 才需要，一般瀏覽器分頁不管是背景同步還是建立/更新/刪除，一律不寫入本地 Dexie。

## 四、各模組現況

### 4.1 體態紀錄（Body Metric）—— 既有功能，作為範本

作為其餘模組的範本，`offline/` 結構是後續模組的複製對象。**非 PWA standalone 裝置**：背景同步整批跳過（`requiresPwaStandalone`），建立/更新/刪除的 `shouldUseOnlinePath` 強制為 `true`（見「三、架構總覽」），`useBodyMetricPage.ts` 的 `onNetworkDown` 斷線降級回呼也不會註冊——一般瀏覽器分頁斷線時直接讓 API 失敗顯示錯誤，不會寫入本地 Dexie。**PWA standalone 裝置**：`onNetworkDown` 判斷條件已從單純 `status===0` 擴大成 `isServerUnreachable()`（含 502/503/504），觸發時同步呼叫 `markServerUnavailable()`（見「三、架構總覽」的「伺服器不可用降級」）。

### 4.2 食物庫 / 動作庫（Food Library / Exercise Library）—— 完成並已接上畫面

- **後端**：`GET /v1/food-items/sync`、`GET /v1/exercises/sync` 兩個游標式增量端點，查詢條件是 `is_public = true OR creator_id = user_id`（公開 Wiki 庫 + 自己的私人/Fork 項目，缺一不可，見 `food_item_repo.py::list_changed_since`）。建立端點補上 `client_uuid` 冪等建立。
- **前端**：`offline/{types,mirrorRepository,pullSync,pushQueue}.ts` + `composables/use{Food,Exercise}CatalogSync.ts`；`useFoodLibraryPage.ts` / `useExerciseLibraryPage.ts` 已接上 `shouldReadLocalMirror` 分流，本地目錄快取（`food_catalog_mirror` / `exercise_catalog_mirror` 表）同時存公開項目與自己的私人項目，用 `isPublic` 欄位區分，`clientUuid` 是本地身分、`serverId` 為 `null` 代表尚未推上去。**背景 pull/push 只在已安裝 PWA standalone 的裝置上跑**（`syncOrchestrator.ts` 的 `MODULE_SYNC_TABLE[...].requiresPwaStandalone`），一般瀏覽器分頁的 `checkAndSyncAllModules()` 會直接跳過這兩個模組，本地 Dexie 表始終不會被寫入，畫面維持純 API 讀寫。
- **食物廠商／分類／過敏原／咖啡因（Dexie v6，2026-10）**：食物庫鏡像新增 `vendors`（內嵌名稱）、`categoryId/categoryName`、`caffeine`、`allergens`（`null`=未知、`[]`=來源標示沒有）、`sourceLabel`。v6 升級時清掉**已同步**的食物列與 `foodCatalog` 游標／修復標記，讓舊裝置完整重新同步（離線草稿 `serverId=null` 保留）；food pull 的 `per_page` 提高到 200，進度由 `pullSync.ts::syncProgress` 供畫面顯示。廠商、分類、過敏原／通路標籤（`food_vendor_mirror`／`food_category_mirror`／`food_option_mirror`）**沒有游標**，由 `registerSync.ts` 的 `refreshReference` 在每次同步檢查、食物 pull 之後整份重抓取代（`syncOrchestrator.ts::refreshReferenceIfAny`，失敗只記錄），僅供選單／篩選／標籤對照，食物顯示用內嵌值。離線搜尋的 `vendor_id`／`channel`／`category_id` 在 `offline/foodFilters.ts`（透過 `useCatalogLibraryPage` 的 `localFilter` 掛入），關鍵字也比對廠商名稱。草稿推送遇 400 `BIZ_RULE_VIOLATION`（廠商／分類離線期間被停用）標成 `conflict`，不丟棄。
- **本機優先模式下新增食物/動作（食物庫、動作庫管理頁，以及飲食紀錄、健身紀錄的「自訂新增」）**：模組為 synced、瀏覽器在線、伺服器沒有被標成不可用時，**先打 API 建立**（payload 帶預先產生的 `client_uuid`），成功後直接寫成 `synced` 列，新增表單也能一併附代表圖片（上傳到公開根項目，url patch 回本機鏡像）。連不上伺服器（status 0／502–504）才降級寫成本機草稿（`syncStatus: 'pending_create'`，沿用同一個 `client_uuid`，之後推送時後端會冪等認出，逾時但其實已建立的情況也不會重複）；有選圖時提示「圖片未上傳，同步後可在卡片上補傳」，圖片不存進 Dexie。伺服器拒絕（4xx）時本機不寫入，對話框保持開啟。模組未同步（本機限定）或本來就離線時直接存草稿、不顯示圖片欄位。實作見 `createCatalogOfflineStack.ts::createOnlineFirst` + `composables/useCatalogLocalFirstCreate.ts`。
- 畫面上編輯/刪除既有項目在離線時不支援（提示「請連線後再試」），這張表本質是「目錄唯讀快取 + 自訂項目 push queue」的混合體。
- **同步時撞名（同名同品牌/同名同部位）的處理**：離線新建的食物/動作若跟伺服器上既有的公開項目撞名，推送當下後端會把這筆請求轉成「Fork 既有公開項目」，**但 fork 出來的私人副本會立刻用你送出的營養素/業務欄位覆寫**（`food_item_service.py::create_food` / `exercise_service.py::create_exercise` 的 `_apply_own_nutrients` / `_apply_own_details`）——你的私人 fork 內容永遠是你自己的資料，跟撞到的公開根項目本身互不影響、可以自由分歧，不會被對方的舊數值蓋過。詳細機制見下方「五、衝突處理邏輯」。

### 4.3 飲食紀錄（Diet Log）—— 完成並已接上畫面

- **後端**：`GET /v1/diet-logs/sync`，建立端點補上冪等 `client_uuid`。
- **前端**：`offline/{types,mirrorRepository,pullSync,nutritionCalculator}.ts` + `composables/useDietLogSync.ts`；`useDietLog.ts` / `useDietLogManagerFlow.ts` 已接上本地優先讀寫（`liveQuery` 即時反映 Dexie 異動，不用手動 refetch）。**非 PWA standalone 裝置**：背景同步跳過，`shouldUseOnlinePath` 強制為 `true`，斷線時 API 失敗只顯示錯誤 toast，不寫入本地 Dexie。**PWA standalone 裝置**：`createBatchLog`／`updateLog`／`deleteLog` 線上直送因連不上伺服器（`isServerUnreachable()`）失敗時，比照體態紀錄降級改寫本機草稿（見「三、架構總覽」的「伺服器不可用降級」），不再是單純顯示錯誤、紀錄哪裡都沒存到。
- **離線建立時的兩案 Fork 邏輯**（已對照後端 Fork 機制驗證）：
  - **情況 A**：挑選本機已快取的公開/私人食物項目 → 直接用伺服器 id 建立紀錄，後端既有的 `fork_food_item` 邏輯照常自動 Fork。
  - **情況 B**：手打全新食物（本地找不到）→ 先用冪等建立把這個食物項目本身推上去拿 id（`resolveFoodServerId`，內部就是呼叫 4.2 的 `pushFoodDraft`），再用該 id 建立飲食紀錄。補推食物時若連不上伺服器，`resolveFoodServerId` 會拋出「連不上伺服器」錯誤（而不是回傳 `null`），線上送出流程因此改存本機草稿、背景推送回報 `network-down`；回傳 `null` 只代表食物被伺服器拒絕（403／409）等真的解析不到的情況（見 `FE-L-SYNC-02`）。健身紀錄的自訂動作（`resolveExerciseServerId`）同理。
- **快照時間點**：`DietLog` 資料表是快照模式（`diet_log.py` 表註解），`logged_calories` 等欄位一旦寫入資料庫就不受之後食物資料異動影響。但 `DietLogCreate` request 本身不接受前端傳快照數值（`diet_log_schema.py`），快照永遠是後端在處理 create 請求當下、用 `food_item_id` 現查現算寫入的——離線建立的紀錄在推送前只是 `pending_create` 草稿，本機畫面顯示的是 `nutritionCalculator.ts` 算出來的「預覽值」，不是真正的快照；快照真正產生的時間點是「推送成功那一刻」，前端拿到 `res.data.logged_calories` 才把本機那筆從預覽值覆寫成伺服器快照（`diet-log/offline/pushQueue.ts:35-46`）。

### 4.4 健身紀錄（Workout Log）—— 完成並已接上畫面

- **後端**：`GET /v1/workout-logs/sync`。修正了一個既有 bug：`WorkoutService.update_session` 原本只有 session 層級欄位變動時才會更新 `updated_at`，若只改了 sets（訓練組數），`updated_at` 不會前進，導致以 `since` 游標拉取增量時會漏掉「只改了 sets」的更新——已修正為只要 `sets` 有變動就一併更新 `updated_at`。
- **前端**：`offline/{types,mirrorRepository,pullSync}.ts` + `composables/useWorkoutLogSync.ts`；`useWorkoutLog.ts` 已接上本地優先讀寫（同樣用 `liveQuery`）。Session + Sets 視為一個整包同步單位（`update_session` 本來就是整批刪除重建 sets，per-set 身分本來就不穩定，所以不對 WorkoutSet 單獨做同步識別）。**非 PWA standalone 裝置**：背景同步跳過，`shouldUseOnlinePath` 強制為 `true`，斷線時 API 失敗只顯示錯誤 toast，不寫入本地 Dexie。**PWA standalone 裝置**：`createLog`／`updateLog`／`deleteLog` 線上直送因連不上伺服器失敗時，同飲食紀錄降級改寫本機草稿（見 4.3、「三、架構總覽」的「伺服器不可用降級」）。

### 4.5 記帳理財（Finance）—— 完成並已接上畫面

**三種模式，自動判斷、不用手動選**（`useFinanceAccessMode.ts`）：

| 模式                   | 條件                                                                                  | 行為                                                                                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `local_only_forced`    | 沒有記帳理財模組權限（多數帳號的預設狀態）                                            | 資料只存這台裝置，不送出任何個人財務資料到後端；唯一例外是首次建立本機分類時讀取公開的系統預設分類（`financeCategoryAPI.listDefaults()`，全域資料、不含個人內容）當作 seed |
| `local_only_by_choice` | **僅限 PWA standalone 裝置**：有權限，且在設定頁把同步關掉                            | 跟上面資料層行為完全一樣，只有文案不同                                                                                                                                     |
| `synced`               | 有權限，且開啟同步；**或裝置不是 PWA standalone**（此時無視同步開關，一律視為已同步） | **等於今天線上版本原本的行為，一行程式碼都沒改**                                                                                                                           |

`/finance` 路由本身已經擋掉「非 PWA + 沒有模組權限」的使用者（見下方「路由變更」），所以能用一般瀏覽器分頁打開這個頁面的人，一定已經有模組權限、伺服器上本來就有他的資料。讓這種使用者在設定頁誤觸開關切成 `local_only_by_choice`，會讓既有伺服器資料瞬間從畫面上消失（沒有反向下載，見下方），新增的紀錄則只留在瀏覽器分頁的 IndexedDB 裡、清快取就可能弄丟——所以非 PWA 分頁直接不給這個選項，`useModuleSyncMode.ts` 的 `mode` 計算與 `SyncSettingsForm.vue` 的開關 UI 都以 `isPwaStandalone` 為前提。

**本機模式支援範圍**：帳戶（含信用卡額度/結帳日）、分類（內建一份預設種子分類，支援使用者自建父子階層）、交易（收入/支出/轉帳/餘額校正，含負債帳戶方向反轉的完整餘額公式）、**預算**（期間計算/分攤加總/捨入邏輯逐行對照後端 `finance_budget_service.py::_build_summary` port 到前端，固定用 Asia/Taipei 曆日，含綁父分類時把子分類交易一併加總的 rollup，對照 `build_budget_category_rollup_ids`）、**儲蓄目標**（`current_amount`/`status` 每次讀取都從連結帳戶的即時餘額重新推導，比照後端 `linked_goal_sync.py` 的 override-not-persist 語意；一帳戶最多一個未封存目標、負債帳戶不可綁定；關閉帳戶會連動移除掛在該帳戶下的目標）、**財務報表**（月報分類佔比／近 N 月趨勢逐函式對照後端 `finance_report_use_case.py::GetFinanceReportUseCase`，月份邊界固定用 Asia/Taipei 曆日，見 `useFinanceReports.ts` 的 `buildLocalMonthlyReport`／`buildLocalTrendReport`）、簡化版儀表板（含預算/目標卡片）。**不支援**：帳戶階層、分帳撥款。

**切換到同步時**：本機既有資料會**單向整批回填推送**到伺服器（分類 → 帳戶 → 預算 → 目標 → 交易，依 FK 相依順序；分類本身又分兩輪，父分類先於子分類處理，子分類才能正確帶上父分類真正的伺服器 id；預算明細需要分類的 serverId、目標的連結帳戶需要帳戶的 serverId，故排在各自依賴之後），用 `client_uuid` 冪等建立確保網路中斷重試不會產生重複交易或重複計算餘額。**分類撞名合併**：分類沒有食物/動作庫那種「撞名即自動 Fork」的後端機制，本機分類若剛好跟使用者自己在其他裝置/連線時已經建過的同名同類型同父分類撞名，回填時會直接重用既有伺服器 id，不會建出重複的一份、子分類也不會因為 parent_id 對不上而斷鏈變成頂層分類（見 `backfillPush.ts::loadExistingCategoryIdByKey`）。已封存的目標推送後會補一次 PATCH 設回 `archived`（`GoalCreate` 沒有 status 欄位，新建一律從 active 起算）。**切換動作本身不含下載**——回填只推不拉，如果同步一段時間後又關掉切回本機模式，切換的當下畫面不會去下載這段期間在伺服器上的異動，伺服器上的資料還在、很安全，只是本機這份快照在切回本機模式的那一刻可能不是最新的。這跟「Finance 完全沒有 pull-sync」是兩回事：PWA standalone 裝置維持在 `synced` 狀態時，`features/finance/offline/pullSync.ts` 已經對五個子資源（帳戶／分類／預算／目標／交易）實作了游標分頁拉取，並透過 `registerSync.ts` 掛進 `syncOrchestrator.ts::checkAndSyncAllModules()`，在 App 啟動／斷線恢復時執行，讓本機鏡像持續跟上伺服器（含其他裝置）的異動。

**推送順序與封存**：`pushAllPendingFinance()` 依「帳戶 → 分類（新增／修改）→ 預算 → 目標（刪除先於建立）→ 交易 → 分類刪除 → 帳戶封存」送出——分類刪除要等引用它的預算／交易先刪掉（否則後端回 409），帳戶封存要等掛在它底下的交易先推上去（封存後的帳戶不能再記帳）。本機封存／重新啟用帳戶記在 `pendingClosedAction`，推送時改呼叫後端獨立的 `/close`、`/reactivate`（不是一般 PATCH），離線內先封存再重新啟用會互相抵銷；各頁「立即同步」也一律走 `pushAllPendingFinance()`，確保順序不受目前所在頁面影響。Pull sync 收到已封存的帳戶（`deleted_at` 非 null）時保留那一列並標成 `isClosed`，不整列刪除——後端交易列表仍會列出已封存帳戶的歷史交易，本機刪掉帳戶會讓這些交易從畫面消失；帳戶清單與儀表板自行濾掉 `isClosed`。

**路由變更**：`src/features/finance/routes.ts` 的 `requiredModule: SystemModuleCode.FINANCE` 仍然保留，但加了 `allowPwaLocalOnlyFallback: true`——`navigationGuard.ts` 在沒有模組權限時，只對「已安裝 PWA standalone」的裝置放行走本機模式，一般瀏覽器分頁沒有模組權限一律導回首頁。`src/config/navigation/menuConfig.ts`（`useSiteFeatureMenu.ts` 消費）的導覽入口可見性用同一條 `isPwaStandalone` 判斷，兩邊行為一致。也就是說：只有已安裝 PWA 才會出現「完全沒有記帳權限也能進去用本機模式」的情況；一般瀏覽器分頁沒有權限的人，跟改動前一樣進不去。

### 4.6 統計分析（本機計算）

`analytics/offline/insightsCompute.ts` 逐函式對照後端 `app/use_cases/insights/get_energy_balance_insights.py`（LOCF 快照、兩段式錨定推估體重、TDEE 校正信心分級、goal_progress／verdict 規則）；飲食分析與健身儀表板的本機計算分別由 `src/features/analytics/offline/dietAnalyticsCompute.ts`、`src/features/analytics/offline/workoutDashboardCompute.ts` 負責，飲食日報表則仍在 `src/features/diet-log/offline/dashboardCompute.ts`。`useAnalyticsInsights`／`useAnalyticsWorkout`／`useAnalyticsDiet` 已接上本機分流，相關模組皆可讀本地時直接算，不呼叫線上 API。

### 4.6.1 體重趨勢（本機計算）

`analytics/offline/weightTrendCompute.ts` 對照後端 `app/features/health/utils/weight_trend.py`（7 日平均、EWMA、回歸速度、分類、停滯、波動、週統計、ETA）與 `app/use_cases/health/get_weight_trend.py`（組裝與四捨五入）。`useAnalyticsWeightTrend` 在體態模組 `shouldReadLocalMirror` 為真時由 `bodyMetricMirror` 本機算，否則打 `GET /v1/body-metrics/trend`；兩條路徑輸出同一形狀，元件不分辨來源。

- **以後端為準，前端用測試對齊**：`test/weightTrendGolden.json` 是用後端 `GetWeightTrendUseCase` 實際跑出的輸入／輸出，`weightTrendCompute.spec.ts` 逐筆比對（含 EWMA 落在 .xx5 的捨入邊界）。**後端改 `weight_trend.py` 的常數或規則時，必須重新產生這份黃金資料並同步前端常數**，否則本機與線上結果會分歧。
- **數值**：後端 Decimal、前端 number；輸出與門檻比較前先捨入 10 位去浮點雜訊，最後用 `roundHalfUp` 到 2 位。
- **序列範圍**：後端只撈 `[start − 28 天, end]` 建序列（EWMA 從該區間第一筆起遞推），本機用同一範圍，不看更早資料。
- **同日多列**：後端每日一筆（唯一索引）。本機鏡像可能同日兩列（離線補登撞到伺服器已有紀錄，推送 409 變 `conflict`），取已在伺服器的列（`serverId` 非 null），再比 `localRevision`；`pending_delete` 排除。
- **鏡像完整性**：結果只在第一次完整 pull 完成後才與線上一致；第一次同步未跑完前，鏡像可能缺較早紀錄。
- **目標體重**：取 `profileSnapshot.targetWeightKg`，第一版不支援畫面覆寫。
- **API 語意**：`rate_*` 減重為正、增重為負；`goal.reason` 非 null 時不顯示 ETA 日期。此預估只依體重回歸，與綜合分析 `goal_progress` 的熱量推估不同；`is_plateau` 僅在 true 時提示。缺資料的 null 與低可信標記由畫面明確呈現，標籤在 `analytics/constants/weightTrendLabels.ts`，回應型別依產生的 OpenAPI。

### 4.7 統一設定介面（`SyncSettingsForm.vue`）

涵蓋體態/飲食/健身/記帳理財：體態/飲食/健身是同一種開關（`el-switch` + 「立即同步」按鈕）；食物庫/動作庫是 Wiki 公開協作目錄（後端 ADR-0003），沒有開關也沒有「立即同步」按鈕，`syncSettings` store 對它們一律視為開啟（舊版 persist 的關閉值也會被忽略，CAT-SW）；記帳理財是特殊的三態控制（沒權限時顯示停用開關 + 提示訊息；有權限時是真正的開關，切到「同步」會觸發 4.5 的回填）。

## 五、衝突處理邏輯

| 模組                                          | 誰贏                                                                                                                                                                                                                                                                                                                                                                                     | 重送安全性                                                                  | 刪除同步                                                        |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Body Metric                                   | 後寫入贏（last-write-wins），同一天重複建立會顯示 409 衝突讓使用者處理                                                                                                                                                                                                                                                                                                                   | `client_uuid` 冪等，安全可重試                                              | 軟刪除 + `deleted_at`，下次拉取時反映                           |
| Workout Log / Diet Log 本體                   | 同 Body Metric 模式，沒有合併 UI                                                                                                                                                                                                                                                                                                                                                         | 同上                                                                        | 同上                                                            |
| Food/Exercise Library（既有項目）             | 不適用——公開項目只讀不本地編輯，沒有「本機改動 vs 伺服器改動」的衝突面                                                                                                                                                                                                                                                                                                                   | —                                                                           | 同上（軟刪除，pull 時反映）                                     |
| Food/Exercise Library（**本機新建**，見 4.2） | **撞名時分支歸分支、資料歸資料**：推送時若偵測到伺服器已有同名（+ 同品牌/同部位）的公開根項目，後端會把這筆請求改成 Fork 既有項目（避免真的建出兩筆重複的公開 wiki 詞條），但 fork 出來的私人副本會立刻用你送出的營養素/業務欄位覆寫，不會繼承對方的舊數值，也**不會回傳 409**——只有「另一種真的意外的唯一性衝突」才會走到 409（見 `food-library/offline/pushQueue.ts` 的 409 分支註解） | `client_uuid` 冪等，安全可重試（重送會直接命中已建立的 Fork，不會重複建立） | 從未推送且未被本機紀錄引用的草稿可本機刪除；已有 server id 的項目需連線刪除 |
| Finance 本機模式                              | 不適用——單一裝置單一寫入者，不存在第二份資料源                                                                                                                                                                                                                                                                                                                                           | 回填推送用 `client_uuid` 冪等，安全可重試                                   | 本機直接刪除；`synced` 模式走既有線上刪除邏輯                   |

## 六、對既有 webapp 的影響

- 記帳理財路由/導覽門檻在 PWA standalone 裝置上放寬（見 4.5）；一般瀏覽器分頁的門檻沒有變，沒有模組權限一樣進不去。
- 飲食紀錄、健身紀錄、體態紀錄、統計分析——這些頁面現在會依「模組權限 × 同步開關 × 裝置是否安裝為 PWA」自動切換本地優先或線上讀寫（食物庫、動作庫沒有同步開關，只看模組權限與是否為 PWA）；一般瀏覽器分頁 + 已同步狀態下，行為與改動前相同。食物庫/動作庫的背景同步（寫入本地 Dexie 這件事本身）也只在 PWA standalone 裝置上執行，一般瀏覽器分頁完全不落地任何資料，不只是「讀取」不受影響。
- 記帳理財原本有權限的使用者，只要不主動去設定頁開新開關，行為也**完全沒變**（預設是本機模式，這是要交付的新行為，不是意外）。

## 七、已知限制

- 記帳理財本機模式：不支援帳戶階層、分帳撥款（預算、儲蓄目標、財務報表皆已補上本地邏輯）。
- 記帳理財的「切換到同步」動作本身只推不拉（見 4.5）；但一旦進入 `synced` 狀態，`features/finance/offline/pullSync.ts` 就會對帳戶／分類／預算／目標／交易五個子資源做伺服器 → 本機的游標分頁拉取（掛在 `syncOrchestrator.ts::checkAndSyncAllModules()`，App 啟動／斷線恢復時執行），不是只有單向回填——這點跟其他模組一致。
- 記帳理財首次建立本機分類時優先拉取公開系統分類，失敗才使用前端內建 12 項 fallback。之後可重試升級，並一併改指向交易／預算與子分類的引用；無法配對的 fallback 保留為待推送的個人分類。
- 食物庫/動作庫本機新建項目：撞名時本機草稿在推送前顯示的是「預覽值」，真正的伺服器快照要等推送完成那一刻才產生（見 4.3 的飲食紀錄快照時間點說明）；離線建立到實際同步之間如果剛好撞名，本機預覽的暫時狀態跟最終落地結果本來就可能有時間差，這是離線優先架構本身的特性，不是資料遺失。
- 食物庫/動作庫目錄快取不支援本機編輯/刪除既有項目（wiki 編輯不在離線功能範圍內）。
- Note 模組離線功能完全沒有動，尚未處理。
- 伺服器不可用降級（見「三、架構總覽」）觸發時，`core/http/handlingErrors.ts::handleError()` 全域攔截器仍會先跳一次它自己的通用錯誤訊息（502/503/504 有收到 HTTP 回應，一律會過這層），使用者可能會先看到一閃而過的通用錯誤 toast，緊接著才是「已先存在本機」的警告——兩則訊息背靠背出現，不是真的錯誤，只是文案疊了一下。要根治需要讓 `handleError()` 對這幾個 gateway 狀態碼特殊處理（不跳它自己的 toast、交給呼叫端判斷），但那是受保護核心檔案，這次先不動，之後有需要再處理。

## 八、下次可以怎麼驗證

1. 在**已安裝的 PWA（standalone）**用一個**沒有**記帳權限的帳號登入，進「記帳理財」——應該進得去，畫面上方有提示條，六個分頁都可以點（含報表）。試著新增帳戶、記一筆支出、設一筆預算、設一個儲蓄目標，重新整理確認資料還在，且目標進度會隨帳戶餘額變化即時更新；報表分頁應該能看到當月分類佔比與趨勢圖。
2. 有記帳權限的帳號，去設定頁把記帳理財同步打開，確認跳出「已推送 N 筆」的成功訊息。
3. 食物庫離線新建一筆跟現有公開項目同名同品牌的食物，連線後同步，確認建立私人 Fork，且保留本機送出的營養素，不被公開根項目的既有數值覆蓋（見 4.2）。
4. 其餘模組維持平常用法測，比對本地優先讀寫切換時畫面行為是否符合預期。
5. PWA 裝置上開發者工具切成離線關掉後端（或直接停掉後端服務，模擬「網路正常但伺服器掛了」）：飲食紀錄新增一筆，應該跳「目前連不上伺服器，已先存在本機，恢復連線後自動同步」警告而不是單純錯誤，畫面（飲食紀錄清單）要能立刻看到剛新增的那筆；健身紀錄、體態紀錄同樣操作應該有一致的行為。重啟後端後，下一次背景重試成功時應自動補同步（目前重試間隔為 10 分鐘，見第三節），也可按「立即同步」驗證。
