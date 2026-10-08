# life-calculator 功能流程

來源檔案：

- `src/features/life-calculator/routes.ts`
- `src/features/life-calculator/api/index.ts`
- `src/features/life-calculator/constants.ts`
- `src/features/life-calculator/composables/usePersonLifeStats.ts`
- `src/features/life-calculator/composables/useLifeCalculatorGranularity.ts`
- `src/features/life-calculator/composables/useLifeGoals.ts`（`updateGoalQuantity` 及簽名）
- `src/features/life-calculator/composables/useLifeCalculatorPeople.ts`（grep）
- `src/features/life-calculator/utils/goalProgress.ts`、`goalTimelineMarkers.ts`
- `src/features/life-calculator/components/PersonFormDialog.vue`（grep）
- `src/features/life-calculator/views/LifeCalculatorView.vue`（grep：選取的人）

## 概觀

人生計算器：為「追蹤對象」（自己或他人）依生日與預計壽命畫出一條由小格子組成的時間軸，並把人生目標標在對應的格子上。路由 `/life-calculator`，`requiresAuth`，**沒有 `requiredModule`**（任何登入者可用）。
API（`/v1/life-calculator/…`）：追蹤對象 `people/` 的 `GET`（不分頁）、`POST`、`PATCH /:id`、`DELETE /:id`；目標 `goals/` 的 `GET`（分頁）、`POST`、`PATCH /:id`、`DELETE /:id`。
所有「人生已過／剩餘」的計算在**前端**完成，後端只存追蹤對象與目標。沒有離線功能。

## 1. 時間軸計算

`usePersonLifeStats(input, granularity)` 是純計算 composable：

```mermaid
flowchart TB
    in["生日（YYYY-MM-DD）＋預計壽命（歲）"] --> p["parseLocalDateOnly：本地時區午夜；日期不合法（例如 2 月 30 日）→ null"]
    p --> end0["預期結束日 = 生日 + 預計壽命 年"]
    end0 --> tot["totalMs = 結束 − 生日（≤ 0 → 無統計）"]
    now["nowMs（每分鐘＋頁面切回前景時刷新）"] --> lived["livedMs = clamp(現在 − 生日, 0, totalMs)"]
    tot --> unit["unitMs = GRANULARITY_DAYS × 一天"]
    lived --> unit
    unit --> st["totalUnits = round(totalMs ÷ unitMs)<br/>unitsLived = min(round(livedMs ÷ unitMs), totalUnits)<br/>daysLived = floor(livedMs ÷ 天)<br/>daysRemaining = ceil((totalMs − livedMs) ÷ 天)<br/>percentUsed = round(livedMs ÷ totalMs × 1000) ÷ 10"]
    st --> cells["unitCells：每格 { isPast: index < unitsLived }"]
```

| 粒度            | 一格           | 排版（`LIFE_CALCULATOR_GRID_CONFIG`） |
| --------------- | -------------- | ------------------------------------- |
| `week`          | 7 天           | 48 列、格 5px、間距 1px               |
| `month`（預設） | 365.25 ÷ 12 天 | 12 列、格 7px、間距 3px               |
| `year`          | 365.25 天      | 5 列、格 20px、間距 4px               |

- 月與年用平均日數換算，因為這是視覺化格子，不需要對齊月曆邊界。
- 格子由上到下、再由左到右填，view 用 `grid-auto-flow: column`。
- `Date.now()` 不是響應式來源，所以用 `nowMs` 承載並每 60 秒、`visibilitychange` 時刷新，長時間停留頁面跨日後統計才會更新；計時器只在元件內建立，卸載時清除（`getCurrentInstance()` 判斷，純函式測試環境不建計時器）。
- 粒度偏好存 `localStorage['life_calculator_granularity']`，讀寫都包 `try/catch`，私密模式無法持久化時仍可當次使用；預設 `month`。

## 2. 預設預計壽命

追蹤對象未填 `expected_age` 時，依性別使用簡化的出生時平均餘命：

| 性別       | 預設  |
| ---------- | ----- |
| 男（M）    | 77 歲 |
| 女（F）    | 84 歲 |
| 其他／未填 | 81 歲 |

出處為內政部 113 年（2024）簡易生命表（國人平均壽命 80.77 歲，男 77.42、女 84.30）；常數註解寫明這是「出生時平均餘命」的簡化預設，不是依目前年齡查表的精確版本（年紀愈大、實際剩餘年數通常比這個數字高），使用者可在表單手動覆寫。表單會即時顯示「不填則預設 N 歲（依性別平均餘命）」。

## 3. 目標：時間軸標記與進度

```mermaid
flowchart TB
    g["目標清單"] --> f{"屬於目前選的人且有 target_date？"}
    f -- 否 --> skip["不標記"]
    f -- 是 --> idx["index = round((目標日 − 生日) ÷ unitMs)"]
    idx --> rng{"0 ≤ index < totalUnits？"}
    rng -- 否 --> skip2["排除（避免產生抓不到格子、悄悄消失卻不報錯的無效索引）"]
    rng -- 是 --> map["Map<格子索引, 目標[]>（同一格可有多個目標）"]
```

量化進度（目標有 `target_quantity` 與 `current_quantity` 才有）：

| 值       | 公式                                                                                                |
| -------- | --------------------------------------------------------------------------------------------------- |
| 百分比   | `min(round(目前 ÷ 目標 × 1000) ÷ 10, 100)`                                                          |
| 剩餘量   | `max(目標 − 目前, 0)`                                                                               |
| 每週配速 | 有目標日期且剩餘量 > 0 且剩餘天數 > 0 時 `ceil(剩餘量 ÷ (剩餘天數 ÷ 7))`，否則 `null`（算不出配速） |

- 沒有量化欄位的目標回傳 `null`，卡片改顯示單純倒數：`daysUntil` → 「還有 N 天」「就是今天」「已過期 N 天」。
- `daysUntil` 以**日曆日**比較、忽略時分秒（今天為 0）。
- 目標狀態三值：`not_started`（未開始）、`in_progress`（進行中）、`done`（已完成）。

## 4. 目標快速加減量

卡片上的 +/− 按鈕走**樂觀更新**：

```mermaid
sequenceDiagram
    participant C as 目標卡片
    participant G as updateGoalQuantity
    participant API as 後端

    C->>G: nextQuantity
    G->>G: 該目標 id 在 pendingQuantityGoalIds？是 → 忽略（擋重疊）
    G->>G: previous = 目前值；畫面先設為 max(next, 0)
    G->>API: PATCH goals/:id { current_quantity }
    alt 失敗（result 為 false 或丟錯）
        G->>G: 還原為 previous，顯示錯誤
    else 成功
        Note over G: 不跳「變更已儲存」，避免干擾連續點擊
    end
    G->>G: finally 移出 pending 集合
```

- 同一張卡片連續點擊時擋下重疊請求，避免「較舊的失敗回滾」蓋掉「較新的成功結果」。
- 一般的新增、編輯目標（表單）走 `createGoal`／`updateGoal`，成功提示「目標新增成功」「變更已儲存」。

## 5. 頁面狀態

- `LifeCalculatorView` 持有 `selectedPersonId`：追蹤對象清單載入或變動後，若目前選的人不在清單內，自動改選第一位（沒有則 `null`）；新增追蹤對象成功後把選取切到新建立的那位。
- 追蹤對象清單**不分頁**（`GET people/` 直接回陣列），目標清單分頁（`useBaseList` 風格的 `queryParams`、`changePage`）。
- 刪除追蹤對象與目標都走 `confirmAndDelete`（目標用 `useBaseList` 的 `handleDelete`，確認文案「確定要刪除「標題」嗎？」）。

## 觀察

- 這個 feature 的日期全部用**瀏覽器本地時區**計算（`new Date(y, m-1, d)`、`setHours(0,0,0,0)`），沒有使用 `core/utils/date` 的台北曆日輔助函式（例如 workout-log 用的 `todayTpeYmd`）；對台灣使用者沒有差異，但海外時區下「今天」可能與其他模組不同。
- `goalUnitIndex` 用 `new Date('YYYY-MM-DD')`（依 ECMAScript 規格會被當成 **UTC 午夜**）解析生日與目標日，而 `usePersonLifeStats` 的 `parseLocalDateOnly` 用**本地午夜**；兩者在 UTC 以外的時區會差最多幾小時，經 `Math.round(÷ unitMs)` 後在週粒度可能於邊界落到相鄰格子。程式碼註解宣稱「跟 `usePersonLifeStats` 用同一套換算」，指的是粒度換算，兩者的日期解析方式並不相同；是否造成實際錯位未驗證。
- 生日欄位對後端來說是日期字串；前端沒有把它轉成時間點上傳，所以沒有時區儲存問題。

## 待確認

- `LifeCalculatorView.vue` 的版面、時間軸格子元件與提示（hover 顯示目標）的實作未讀；只用 grep 確認選取對象邏輯。
- `types/index.ts` 的 `LifeCalculatorPerson`、`LifeGoal` 欄位（例如 `note`、`category`）未讀。
- 追蹤對象是否有數量上限、是否能設定「自己」，前端沒有看到。
- 上述日期解析差異是否影響標記位置，需要在非 UTC 時區實測。
