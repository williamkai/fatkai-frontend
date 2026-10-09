# onboarding 功能流程

來源檔案：

- `src/features/onboarding/routes.ts`
- `src/features/onboarding/composables/useOnboardingWizard.ts`
- `src/features/onboarding/composables/useSyncPreferenceOnboarding.ts`
- `src/features/onboarding/views/OnboardingIntroView.vue`、`OnboardingBodyView.vue`、`OnboardingSyncPreferenceView.vue`（僅 router 與 composable 使用行）
- `src/router/navigationGuard.ts`
- `src/features/auth/composables/redirectAfterAuthLogin.ts`
- `README.md`

## 概觀

新使用者的初次設定：個人資料精靈 → 體態設定 →（僅 PWA standalone）逐模組同步偏好。路由 `/welcome-profile`，掛 `BlankLayout`，父層 `requiresAuth`，子路由都有 `skipGenderGate`：

| 路徑                               | name                       | 說明                                    |
| ---------------------------------- | -------------------------- | --------------------------------------- |
| `/welcome-profile/intro`           | `OnboardingIntro`          | 歡迎頁                                  |
| `/welcome-profile/profile`         | `OnboardingProfile`        | 基本資料精靈（4 步）                    |
| `/welcome-profile/body`            | `OnboardingBody`           | 體態設定                                |
| `/welcome-profile/sync-preference` | `OnboardingSyncPreference` | 同步設定；另有 `skipSyncPreferenceGate` |

`/welcome-profile` 本身 `redirect` 到 `OnboardingIntro`。

## 1. 誰會被送進來

進入點不是選單，而是兩道守衛（細節見[第 2 層](../02-routes-and-guards.md) §3、§4）與登入後導向：

```mermaid
flowchart TB
    login["登入／Google 登入成功"] --> g{"user.gender 有值？"}
    g -- 否 --> intro["OnboardingIntro"]
    g -- 是 --> home["home"]
    any["任一沒有 skipGenderGate 的路由<br/>（已登入且性別為空）"] --> intro
    pwa["任一沒有 skipSyncPreferenceGate 的路由<br/>（已登入、性別已設、PWA standalone、<br/>尚未完成同步精靈）"] --> sp["OnboardingSyncPreference"]
```

- 導入依據是 `UserInfo.gender`，不是「有沒有看過精靈」；性別已存在代表基本資料精靈已完成。

## 2. 基本資料精靈（4 步）

```mermaid
stateDiagram-v2
    [*] --> 步驟0
    步驟0: 步驟 0（沒有驗證）
    步驟1: 步驟 1 性別、生日
    步驟2: 步驟 2 飲食目標、熱量調整、目標體重
    步驟3: 步驟 3 三大營養素比例
    步驟0 --> 步驟1: 下一步
    步驟1 --> 步驟2: 性別與生日皆已填
    步驟2 --> 步驟3: 驗證通過
    步驟3 --> 儲存: 比例總和 = 100%
    步驟3 --> 步驟2: 上一步
    步驟2 --> 步驟1: 上一步
    步驟1 --> 步驟0: 上一步
    步驟0 --> [*]: 上一步 → OnboardingIntro
    儲存 --> [*]: 成功 → OnboardingBody
```

> 步驟 0 的內容（畫面標題）未讀 `OnboardingProfileWizardView.vue`；只確認步驟 1 是性別與生日、步驟 2 是飲食目標、步驟 3 是營養素比例（`validateCurrentProfileStep`）。

| 驗證   | 規則                                                                                                                         |
| ------ | ---------------------------------------------------------------------------------------------------------------------------- |
| 步驟 1 | 性別、生日必填                                                                                                               |
| 步驟 2 | 飲食目標必選；熱量調整為整數且介於 -2000～2000 kcal（對齊後端 `UserProfileUpdate.calorie_offset`）；目標體重必填且 20–300 kg |
| 步驟 3 | 碳水／蛋白質／脂肪比例總和必須為 100%                                                                                        |

```mermaid
sequenceDiagram
    participant W as useOnboardingProfileWizard
    participant API as userAPI
    participant D as userDetailSession
    participant R as Router

    W->>API: onMounted → GET /v1/users/me
    W->>D: 換證檢查 → applyUserDetailToAuthStore
    W->>W: 既有 profile 寫入表單、比對預設比例預選
    Note over W: loadMe 直接寫表單，<br/>不會觸發 setGoalType 的預設值覆蓋
    W->>W: 使用者操作；切換飲食目標時 setGoalType 才套預設熱量調整
    W->>API: PATCH /v1/users/me（purpose 依 goal_type 推導）
    API-->>W: UserDetail
    W->>D: 換證檢查 → applyUserDetailToAuthStore
    W->>R: push OnboardingBody
```

- **預設熱量調整**：減脂 -250、維持 0、增肌 +250（`DEFAULT_CALORIE_OFFSET_BY_GOAL`），只在使用者**主動切換**目標時套用。
- **`purpose` 不再單獨詢問**：後端是自由文字欄位且全站沒有依它計算，原本與 `goal_type` 語意重疊；現在送出時依目標推導（減脂 `lose_fat`、維持 `maintain_health`、增肌 `gain_muscle`），帳戶設定頁仍可編輯。
- **目標與熱量方向不一致只警告不阻擋**（`goalDirectionWarning`）：例如減脂但熱量調整 ≥ 0。
- 三大營養素有預設方案（`DIET_MACRO_PRESETS`），手動調整後若與某方案完全一致會自動選回該方案，否則標為 `custom`。
- 用兩個 `useAsyncGuard`（載入與儲存）：元件卸載後不再導頁或更新狀態。

## 3. 體態設定

```mermaid
flowchart TB
    sub["submitBodyAndGoHome"] --> w{"體重 > 0？"}
    w -- 否 --> w1["warning「請輸入有效體重」"]
    w -- 是 --> h{"身高 > 0？"}
    h -- 否 --> h1["warning「請輸入有效身高」"]
    h -- 是 --> a{"已選活動量？"}
    a -- 否 --> a1["warning「請選擇活動量」"]
    a -- 是 --> api["bodyMetricAPI.create<br/>POST 體態紀錄（record_date = 今天）"]
    api -- 成功 --> ok["success「體態資料已建立」→ push home"]
    api -- 失敗 --> err["顯示錯誤，留在本頁"]
```

- 身高與活動量連同體重、性別、生日是 BMR／TDEE 計算的必要輸入，任一缺漏就整組算不出來（`bmrCalculator.ts` 註解），所以這裡強制填寫。
- 此步驟**直接呼叫 `bodyMetricAPI.create`**（線上），不經 body-metric 的離線寫入路徑。

## 4. 同步偏好精靈（僅 PWA standalone）

```mermaid
sequenceDiagram
    participant G as 路由守衛
    participant V as OnboardingSyncPreferenceView
    participant C as useSyncPreferenceOnboarding
    participant ST as syncSettings／localMirrorPreference store
    participant O as syncOrchestrator
    participant R as Router

    G->>V: 導向 /welcome-profile/sync-preference
    V->>C: 為 4 個模組各建一個草稿開關
    Note over C: 只問 BODY_METRIC、DIET_LOG、<br/>WORKOUT_LOG、FINANCE。<br/>FOOD_LIB／EXERCISE_LIB 目錄快取<br/>永遠背景同步，不獨立詢問
    V->>C: 使用者切換開關（只改草稿）
    V->>C: finish()
    C->>ST: 逐模組 setSyncEnabled(草稿值)
    C->>ST: completeSyncPreferenceOnboarding()
    C->>O: checkAndSyncAllModules()（不等待）
    alt 同步檢查失敗
        C-->>V: warning「初次同步沒有成功，稍後會自動重試」
    end
    C->>R: push home
```

- 畫面上的開關只改**草稿**：`syncSettingsStore` 預設全部關閉，若切換就即時生效，使用者還沒按「完成設定」資料就已被拉下來，等於精靈白問。
- `finish` 立刻補一次跨模組同步，否則第一次登入這台裝置時本機鏡像是空的，要等重新整理或斷線恢復才會拉資料。
- 沒有該模組權限的列，`hasModulePermission` 為 `false`；畫面如何呈現未讀。

## 5. 完整路徑（PWA 新使用者）

```mermaid
flowchart LR
    a["登入"] --> b["Intro"] --> c["Profile<br/>（4 步）"] --> d["Body"] --> e["push home"]
    e --> f{"守衛：PWA standalone 且<br/>尚未完成同步精靈？"}
    f -- 是 --> g["SyncPreference"] --> h["push home"]
    f -- 否 --> i["home"]
    h --> i
```

- 體態步驟結束後是 `router.push({ name: 'home' })`，由守衛接手把 PWA 使用者再導去同步精靈；非 PWA 使用者直接到首頁。這條銜接是依守衛規則推得，沒有在 onboarding 程式內顯式處理。

## 觀察

- `onboarding` 同時依賴 `user`（API、session、型別）與 `body-metric`（API、型別），見第 3 層的 feature 依賴表（`onboarding → user` 6 條、`onboarding → body-metric` 3 條）。
- `useOnboardingProfileWizard` 與 `user` 的 `useUserProfile` 的表單預設值與載入邏輯重複（欄位預設 50／20／30、`maintain`），差別在精靈會依目標套預設熱量調整，並以步驟驗證取代單次儲存驗證。
- 精靈期間（性別尚未設定）能存取的頁面只有 `skipGenderGate` 的少數路由，使用者無法繞過精靈去其他頁面。

## 待確認

- `OnboardingProfileWizardView.vue`、`OnboardingBodyView.vue`、`OnboardingIntroView.vue`、`OnboardingSyncPreferenceView.vue` 的畫面行為未讀，步驟 0 的內容未確認。
- `OnboardingBodyView.vue` 第 14 行有 `router.push({ name: 'OnboardingProfile' })`，推測是「上一步」按鈕，沒有確認。
- 非 PWA 裝置完成精靈後是否永遠不會進同步偏好頁，依 `navigationGuard.ts` 的 `isPwaStandalone` 條件推得。
- `useSyncPreferenceOnboarding` 的 `finish` 在使用者沒有任何模組權限時的行為（`hasModulePermission` 為 `false` 的列是否仍可切換）未讀畫面確認。
