# analytics 功能流程

來源檔案：

- `src/features/analytics/routes.ts`
- `src/features/analytics/api/index.ts`
- `src/features/analytics/views/AnalyticsView.vue`（開頭至分頁切換段）
- `src/features/analytics/composables/useAnalyticsInsights.ts`
- `src/features/analytics/composables/useAnalyticsFetchGuard.ts`
- `src/features/analytics/composables/useAnalyticsDiet.ts`、`useAnalyticsWorkout.ts`（僅 grep 出的分流行）
- `src/features/analytics/offline/insightsCompute.ts`（檔頭註解與函式清單）
- `src/features/analytics/utils/analyticsDateRange.ts`（grep）
- `src/features/analytics/constants/insightsVerdict.ts`（grep）
- `src/features/diet-log/offline/analyticsCompute.ts`、`src/features/workout-log/offline/dashboardCompute.ts`（僅檔頭）
- `README.md`

## 概觀

依模組彙整圖表與統計。路由 `/analytics`，`requiresAuth` + `requiredModulesAny: [DIET_LOG, WORKOUT_LOG]`（任一即可）。**只有一條路由與一個 `AnalyticsView`**，元件依 `workout/`、`diet/`、`insights/`、`shared/` 分組，是 `README.md` 刻意記錄的 feature 結構例外。
API（四支）：

| 分頁                 | API                                                   |
| -------------------- | ----------------------------------------------------- |
| 訓練                 | `POST /v1/workout-logs/dashboard`、`GET` 篩選中繼資料 |
| 飲食                 | `GET /v1/diet-logs/analytics`                         |
| 綜合分析（insights） | `GET /v1/insights/energy-balance`                     |

`analytics` 自己沒有資料表與鏡像：它**讀**別的 feature 的鏡像（`bodyMetricMirror`、`dietLogMirror`、`workoutSessionMirror`、`exerciseCatalogMirror`）並在本機算出與 API 同形狀的結果。因此與 `diet-log`、`workout-log`、`body-metric`、`user` 都有 import 關係（第 3 層依賴表）。

## 1. 三個分頁與可見條件

```mermaid
flowchart TB
    v["AnalyticsView"] --> tabs{"分頁可見性"}
    tabs --> w["訓練 workout<br/>需 WORKOUT_LOG"]
    tabs --> d["飲食 diet<br/>需 DIET_LOG"]
    tabs --> i["綜合分析 insights<br/>需 BODY_METRIC ∧ DIET_LOG"]
    v --> cur{"目前分頁仍可用？"}
    cur -- 否 --> first["自動切到第一個可用分頁"]
    d -. "首次切到才抓" .-> df["fetchData"]
    i -. "首次切到才抓" .-> idf["fetchData"]
```

- 預設分頁是 `workout`；若沒有訓練權限會落到第一個可用分頁。
- 飲食與綜合分析是**懶載入**：`watch(activeTab)` 偵測到切換且尚未抓過（`hasFetched`）才呼叫 `fetchData`。
- 綜合分析要求 `BODY_METRIC` 與 `DIET_LOG` 兩個模組，對齊後端 `require_module(DIET_LOG, BODY_METRIC)` 的雙模組權限閘門。

## 2. 本機計算或打 API

三個分頁用同一個模式：先依模組的 `shouldReadLocalMirror` 決定來源，再統一收尾。

```mermaid
flowchart TB
    f["fetchData／fetchDashboard"] --> r{"查詢區間 ≤ 365 個曆日？<br/>warnIfAnalyticsRangeTooLong"}
    r -- 否 --> warn["warning「查詢區間不可超過 365 個曆日」<br/>不查詢"]
    r -- 是 --> g["useAnalyticsFetchGuard.run"]
    g --> m{"來源"}
    m -- "對應模組都讀本機鏡像" --> loc["讀 Dexie 鏡像<br/>→ 本機 compute 函式"]
    m -- 否 --> api["analyticsAPI.*"]
    loc --> apply["套用結果"]
    api --> ok{"result 為 false？"}
    ok -- 是 --> thr["丟錯 → catch：清掉舊資料並提示"]
    ok -- 否 --> apply
```

| 分頁     | 本機條件                                 | 本機資料來源                                              | 本機 compute                                                                                                           |
| -------- | ---------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 飲食     | `DIET_LOG` 讀本機                        | `dietLogMirror`                                           | `diet-log/offline/analyticsCompute.ts`（port 自後端 `DietLogService.get_diet_log_analytics`）                          |
| 訓練     | `WORKOUT_LOG` 讀本機                     | `workoutSessionMirror` + `exerciseCatalogMirror`          | `workout-log/offline/dashboardCompute.ts`（`buildWorkoutFilterMetadata` 等，port 自後端 `get_workout_dashboard.py`）   |
| 綜合分析 | **`BODY_METRIC` 與 `DIET_LOG` 都**讀本機 | `bodyMetricMirror` + `dietLogMirror` + `profile_snapshot` | `analytics/offline/insightsCompute.ts`（`computeEnergyBalanceInsights`，port 自後端 `get_energy_balance_insights.py`） |

- **兩份鏡像同源才走本機**：綜合分析只在兩個模組都讀本機鏡像時才用本機計算，否則走 API，避免兩邊同步狀態分歧時讀到不保證即時的鏡像。
- `useAnalyticsFetchGuard`：收斂三個 composable 重複的「`let current = true` + `guard.run(fn)` + 收尾」樣板（L-ANALYTICS-01）。只有這次呼叫仍是最新一次時才呼叫 `onSettle()` 收尾 `isLoading`／`hasFetched`，避免較舊呼叫的收尾蓋掉較新呼叫還在進行的狀態。
- 查詢區間上限 `MAX_ANALYTICS_CALENDAR_DAYS = 365`；預設起始日是當年年初（`getYearStart`）、結束日是今天。
- 篩選條件有「已套用」與「編輯中」兩份：`appliedQuery` 記錄實際查詢條件，`hasPendingFilterChange` 為兩者不同時，提示使用者按下套用。

## 3. 綜合分析（insights）的計算流程

`computeEnergyBalanceInsights` 逐函式 port 自後端，資料流如下（檔頭註解）：

```mermaid
flowchart TB
    body_q["查詢區間內的體態（依日期升冪）"] --> win["有效區間、實測體重、weight 摘要"]
    body_all["迄日以前全部體態"] --> locf["LOCF：每日 target_kcal<br/>沒有新體態就沿用『該日及以前最近一筆』的 target_calories 或 tdee"]
    diet["飲食日加總 buildDailyRows<br/>（來自 diet-log/offline/analyticsCompute）"] --> cons["每日 consumed"]
    win --> daily
    locf --> daily
    cons --> daily["合併為 daily[]"]
    daily --> energy["energy：recorded／adjusted 雙軌"]
    daily --> weight["weight"]
    daily --> ref["reference"]
    daily --> verdict["verdict"]
    daily --> gp["goal_progress"]
    daily --> cal["tdee_calibration"]
```

名詞對照（與後端 docstring 一致）：

| 名詞                  | 意義                                                                                |
| --------------------- | ----------------------------------------------------------------------------------- |
| LOCF                  | 某天若沒有新體態，目標熱量沿用最近一筆快照                                          |
| recorded／adjusted    | 熱量雙軌：`recorded` 只算有真實飲食紀錄的日子，`adjusted` 含缺日補值                |
| `balance_kcal`        | 當日攝取 − 當日計畫目標，供遵從度與 verdict，**不用於體重推估**                     |
| `projected_weight_kg` | 錨定推估：最後一筆體態之前以 `start_weight` 為錨點，之後改用 `last_measured_weight` |

- 畫面只在 `meta.can_compute_energy && energy.adjusted` 時顯示熱量圖；有 `weight` 才顯示體重圖。
- `dietGapRanges`：由 `daily[]` 算出「缺飲食紀錄的日期區段」，供圖上標示。
- `goal_progress.projection_extension` 缺值時補成空陣列。
- `verdict.code` 對應 `insightsVerdict.ts` 的文案；常數註解寫明「與後端 `InsightsVerdictCode` 同步」，未知代碼的處理依 `isInsightsVerdictCode`。

## 4. 錯誤與狀態

- 失敗時 `data = null`、`appliedQuery = null` 並 `showComposableApiErrorToast`（不留舊資料）。
- 2xx 但 `result: false` 也視為失敗，丟出訊息交給 catch（比照 body-metric）。
- `resetFilters` 回到「年初～今天」並立刻重新查詢。

## 觀察

- `analytics` 沒有自己的離線儲存，但有一份約 1100 行的 `insightsCompute.ts`，是前端中最大的「後端規則移植」。後端改動熱量平衡、TDEE 校準、verdict 規則時，前端必須同步，否則本機模式與 API 模式結果會不同。
- 三個本機 compute 都在**被讀取的 feature** 內（`diet-log`、`workout-log`）或 `analytics/offline/`，而不是集中在 `analytics`；理由是各自註解說的：只需要該 feature 自己的資料，與後端 use case 的放置位置對應。
- 訓練分頁的本機模式只看 `WORKOUT_LOG` 的 `shouldReadLocalMirror`，卻同時讀 `exerciseCatalogMirror`（動作名稱與部位）；與綜合分析的「兩模組都要」閘門不同，沒有檢查 `EXERCISE_LIB`。路由本身不需要 `EXERCISE_LIB`，但 `workout-log` 路由需要。
- 查詢區間 365 天的限制在前端 `warnIfAnalyticsRangeTooLong` 擋下；後端上限是否相同未查。

## 待確認

- `AnalyticsView.vue` 的圖表元件（ApexCharts 設定）、月曆元件、訓練分頁的明細表與趨勢圖行為未讀。
- `useAnalyticsWorkout.ts`（528 行）只讀了分流相關 grep 行；`minWeightThresholds`、`selectedSummaryKey`、`trendMetricMode` 等狀態的互動未畫圖。
- `insightsCompute.ts` 約 1100 行只讀了檔頭與函式清單，ETA、TDEE 校準、`clampProjectedTowardTarget` 等規則未逐行核對，與後端的一致性未驗證。
- `useAnalyticsDiet.ts` 的月份切換（`selectMonth`、`monthsInRange`、`dailyForSelectedMonth`）流程未讀。
- 後端 `/v1/workout-logs/dashboard` 為何用 `POST`（`AnalyticsWorkoutAggregationParams` 含較多條件）未查。
