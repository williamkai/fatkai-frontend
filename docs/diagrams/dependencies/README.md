<!-- 此檔由 scripts/genDependencyDiagrams.mjs 產生，請勿手動修改；重跑：npm run diagrams:deps -->

# 第 3 層：依賴關係圖與規則檢查

由 `scripts/genDependencyDiagrams.mjs` 解析 `src/` 內所有非測試檔的 import 產生。線上的數字是 import 語句數量，不是呼叫次數。

> 限制：只看得到明確寫出的 import。`unplugin-auto-import`（`ref`、`useRouter`、`ElMessage`，以及 `composables/`、各 feature `composables/`、`stores/` 的具名匯出）和 `unplugin-vue-components`（元件）自動注入的符號沒有 import 語句，不會出現在圖上，也不會被規則檢查抓到。

掃描範圍：591 個檔案、1670 條 import 邊（已排除 spec／test／`.d.ts`）。

## 1. 分層之間的依賴

不含 `app-root`。違規細節請看下方規則檢查。

```mermaid
flowchart TB
    n_components_shared["components（共用）"]
    n_composables_shared["composables（共用）"]
    n_config["config"]
    n_core["core"]
    n_feature_api["feature api"]
    n_feature_components["feature components"]
    n_feature_composables["feature composables"]
    n_feature_offline["feature offline"]
    n_feature_other["feature 其他"]
    n_feature_routes["feature routes"]
    n_feature_stores["feature stores"]
    n_feature_types["feature types"]
    n_feature_views["feature views"]
    n_layouts["layouts"]
    n_offline["offline（App 層）"]
    n_router["router"]
    n_seo["seo"]
    n_stores["stores（全站）"]
    n_components_shared -->|3| n_composables_shared
    n_components_shared -->|5| n_config
    n_components_shared -->|4| n_core
    n_components_shared -->|2| n_feature_composables
    n_composables_shared -->|4| n_config
    n_composables_shared -->|18| n_core
    n_composables_shared -->|5| n_offline
    n_composables_shared -->|1| n_router
    n_config -->|1| n_core
    n_core -->|1| n_feature_types
    n_feature_api -->|52| n_core
    n_feature_api -->|4| n_feature_other
    n_feature_api -->|30| n_feature_types
    n_feature_components -->|8| n_composables_shared
    n_feature_components -->|11| n_config
    n_feature_components -->|42| n_core
    n_feature_components -->|26| n_feature_composables
    n_feature_components -->|1| n_feature_offline
    n_feature_components -->|97| n_feature_other
    n_feature_components -->|3| n_feature_stores
    n_feature_components -->|95| n_feature_types
    n_feature_components -->|1| n_offline
    n_feature_components -->|4| n_stores
    n_feature_composables -->|10| n_composables_shared
    n_feature_composables -->|2| n_config
    n_feature_composables -->|139| n_core
    n_feature_composables -->|60| n_feature_api
    n_feature_composables -->|107| n_feature_offline
    n_feature_composables -->|47| n_feature_other
    n_feature_composables -->|88| n_feature_types
    n_feature_composables -->|71| n_offline
    n_feature_composables -->|1| n_router
    n_feature_composables -->|8| n_stores
    n_feature_offline -->|24| n_core
    n_feature_offline -->|12| n_feature_api
    n_feature_offline -->|1| n_feature_composables
    n_feature_offline -->|1| n_feature_other
    n_feature_offline -->|28| n_feature_types
    n_feature_offline -->|58| n_offline
    n_feature_other -->|1| n_composables_shared
    n_feature_other -->|4| n_core
    n_feature_other -->|1| n_feature_composables
    n_feature_other -->|19| n_feature_types
    n_feature_routes -->|10| n_core
    n_feature_routes -->|6| n_feature_offline
    n_feature_routes -->|1| n_feature_other
    n_feature_routes -->|53| n_feature_views
    n_feature_routes -->|2| n_layouts
    n_feature_stores -->|1| n_feature_other
    n_feature_types -->|3| n_core
    n_feature_types -->|1| n_feature_offline
    n_feature_types -->|1| n_feature_other
    n_feature_views -->|3| n_composables_shared
    n_feature_views -->|2| n_config
    n_feature_views -->|18| n_core
    n_feature_views -->|39| n_feature_components
    n_feature_views -->|29| n_feature_composables
    n_feature_views -->|26| n_feature_other
    n_feature_views -->|19| n_feature_types
    n_feature_views -->|1| n_seo
    n_offline -->|22| n_core
    n_offline -->|6| n_feature_offline
    n_offline -->|1| n_feature_types
    n_offline -->|14| n_stores
    n_router -->|4| n_core
    n_router -->|17| n_feature_routes
    n_router -->|2| n_layouts
    n_router -->|1| n_stores
    n_seo -->|1| n_config
    n_stores -->|1| n_config
    n_stores -->|2| n_core
    n_stores -->|1| n_feature_composables
    n_stores -->|1| n_feature_types
```

## 2. feature 之間的依賴

實線為至少有一條非 type-only import；虛線為全部都是 type-only。

```mermaid
flowchart LR
    f_admin["admin"]
    f_analytics["analytics"]
    f_auth["auth"]
    f_body_metric["body-metric"]
    f_diet_log["diet-log"]
    f_exercise_library["exercise-library"]
    f_file["file"]
    f_finance["finance"]
    f_food_library["food-library"]
    f_home["home"]
    f_image_transform["image-transform"]
    f_note["note"]
    f_notification["notification"]
    f_onboarding["onboarding"]
    f_user["user"]
    f_workout_log["workout-log"]
    f_admin -.->|1| f_exercise_library
    f_admin -.->|1| f_food_library
    f_admin -->|3| f_image_transform
    f_analytics -.->|1| f_body_metric
    f_analytics -->|3| f_diet_log
    f_analytics -->|3| f_user
    f_analytics -->|1| f_workout_log
    f_auth -->|1| f_notification
    f_body_metric -->|4| f_user
    f_diet_log -.->|1| f_analytics
    f_diet_log -.->|1| f_body_metric
    f_diet_log -->|14| f_food_library
    f_exercise_library -->|1| f_workout_log
    f_food_library -->|1| f_diet_log
    f_home -->|4| f_note
    f_note -->|1| f_file
    f_onboarding -->|3| f_body_metric
    f_onboarding -->|6| f_user
    f_user -->|2| f_auth
    f_user -->|1| f_body_metric
    f_user -->|1| f_diet_log
    f_user -->|1| f_exercise_library
    f_user -->|7| f_finance
    f_user -->|1| f_food_library
    f_user -->|1| f_workout_log
    f_workout_log -.->|1| f_analytics
    f_workout_log -->|15| f_exercise_library
```

| 來源 feature     | 目標 feature     | import 數 | 其中 type-only |
| ---------------- | ---------------- | --------- | -------------- |
| admin            | exercise-library | 1         | 1              |
| admin            | food-library     | 1         | 1              |
| admin            | image-transform  | 3         | 1              |
| analytics        | body-metric      | 1         | 1              |
| analytics        | diet-log         | 3         | 1              |
| analytics        | user             | 3         | 2              |
| analytics        | workout-log      | 1         | 0              |
| auth             | notification     | 1         | 0              |
| body-metric      | user             | 4         | 3              |
| diet-log         | analytics        | 1         | 1              |
| diet-log         | body-metric      | 1         | 1              |
| diet-log         | food-library     | 14        | 6              |
| exercise-library | workout-log      | 1         | 0              |
| food-library     | diet-log         | 1         | 0              |
| home             | note             | 4         | 2              |
| note             | file             | 1         | 0              |
| onboarding       | body-metric      | 3         | 1              |
| onboarding       | user             | 6         | 2              |
| user             | auth             | 2         | 1              |
| user             | body-metric      | 1         | 0              |
| user             | diet-log         | 1         | 0              |
| user             | exercise-library | 1         | 0              |
| user             | finance          | 7         | 0              |
| user             | food-library     | 1         | 0              |
| user             | workout-log      | 1         | 0              |
| workout-log      | analytics        | 1         | 1              |
| workout-log      | exercise-library | 15        | 6              |

## 3. 規則檢查

R1–R5 出處為 `AGENTS.md`／`README.md` 的分層契約，命中即違規。R6、R7 標「參考」：專案規則沒有明文禁止，只列出來方便看耦合。

| 規則 | 說明                                                                                      | 命中數 |
| ---- | ----------------------------------------------------------------------------------------- | ------ |
| R1   | core 不得 import stores／features／config（例外：request.ts 的 type-only RefreshPayload） | 0      |
| R2   | views 不得直接 import api 或 core/http/request                                            | 0      |
| R3   | components 不得直接 import api 或 core/http/request                                       | 0      |
| R4   | api 層不得 import composables／components／views／stores                                  | 0      |
| R5   | offline（App 層）對 feature 只允許 type-only import                                       | 0      |
| R6   | （參考）共用 composables／components import 特定 feature（type-only 除外）                | 2      |
| R7   | （參考）feature 之間非 type-only 的互相 import                                            | 49     |

### R6 明細

- `components/Layout/BottomTabBar.vue → features/auth/composables/useAuth.ts`
- `components/Layout/HeaderDesktop.vue → features/auth/composables/useAuth.ts`

### R7 明細

- `features/admin/components/AdminImageTransformTrialResult.vue → features/image-transform/composables/useImageTransformDetail.ts`
- `features/admin/components/AdminImageTransformTrialResult.vue → features/image-transform/constants.ts`
- `features/analytics/components/insights/InsightsMetaSummary.vue → features/user/types/index.ts`
- `features/analytics/composables/useAnalyticsDiet.ts → features/diet-log/offline/analyticsCompute.ts`
- `features/analytics/composables/useAnalyticsWorkout.ts → features/workout-log/offline/dashboardCompute.ts`
- `features/analytics/offline/insightsCompute.ts → features/diet-log/offline/analyticsCompute.ts`
- `features/auth/composables/useAuth.ts → features/notification/composables/usePushNotifications.ts`
- `features/body-metric/components/BodyMetricSummary.vue → features/user/types/index.ts`
- `features/diet-log/composables/useDietLog.ts → features/food-library/composables/useFoodCatalogSync.ts`
- `features/diet-log/composables/useDietLog.ts → features/food-library/offline/mirrorRepository.ts`
- `features/diet-log/composables/useDietLog.ts → features/food-library/offline/pushQueue.ts`
- `features/diet-log/composables/useDietLogManagerFlow.ts → features/food-library/composables/useFoodCatalogSync.ts`
- `features/diet-log/composables/useDietLogManagerFlow.ts → features/food-library/composables/useFoodImageUpload.ts`
- `features/diet-log/composables/useDietLogManagerFlow.ts → features/food-library/offline/mirrorRepository.ts`
- `features/diet-log/composables/useDietLogManagerFlow.ts → features/food-library/offline/mirrorToItem.ts`
- `features/diet-log/offline/pushQueue.ts → features/food-library/offline/pushQueue.ts`
- `features/exercise-library/composables/useExerciseLibraryPage.ts → features/workout-log/offline/mirrorRepository.ts`
- `features/food-library/composables/useFoodLibraryPage.ts → features/diet-log/offline/mirrorRepository.ts`
- `features/home/routes.ts → features/note/views/PublicNoteDetailView.vue`
- `features/home/routes.ts → features/note/views/PublicNoteListView.vue`
- `features/note/composables/useNoteUpload.ts → features/file/api/index.ts`
- `features/onboarding/composables/useOnboardingWizard.ts → features/body-metric/api/index.ts`
- `features/onboarding/composables/useOnboardingWizard.ts → features/body-metric/types/index.ts`
- `features/onboarding/composables/useOnboardingWizard.ts → features/user/api/index.ts`
- `features/onboarding/composables/useOnboardingWizard.ts → features/user/composables/useDietGoalHints.ts`
- `features/onboarding/composables/useOnboardingWizard.ts → features/user/composables/userDetailSession.ts`
- `features/onboarding/composables/useOnboardingWizard.ts → features/user/utils/macroRatios.ts`
- `features/user/components/SyncSettingsForm.vue → features/body-metric/composables/useBodyMetricSync.ts`
- `features/user/components/SyncSettingsForm.vue → features/diet-log/composables/useDietLogSync.ts`
- `features/user/components/SyncSettingsForm.vue → features/exercise-library/composables/useExerciseCatalogSync.ts`
- `features/user/components/SyncSettingsForm.vue → features/finance/composables/useFinanceAccessMode.ts`
- `features/user/components/SyncSettingsForm.vue → features/finance/composables/useFinanceAccountSync.ts`
- `features/user/components/SyncSettingsForm.vue → features/finance/composables/useFinanceBudgetSync.ts`
- `features/user/components/SyncSettingsForm.vue → features/finance/composables/useFinanceCategorySync.ts`
- `features/user/components/SyncSettingsForm.vue → features/finance/composables/useFinanceGoalSync.ts`
- `features/user/components/SyncSettingsForm.vue → features/finance/composables/useFinanceManualSync.ts`
- `features/user/components/SyncSettingsForm.vue → features/finance/composables/useFinanceTransactionSync.ts`
- `features/user/components/SyncSettingsForm.vue → features/food-library/composables/useFoodCatalogSync.ts`
- `features/user/components/SyncSettingsForm.vue → features/workout-log/composables/useWorkoutLogSync.ts`
- `features/user/composables/userDetailSession.ts → features/auth/api/index.ts`
- `features/workout-log/components/ExerciseSelectorDrawer.vue → features/exercise-library/constants/exercisePartIcons.ts`
- `features/workout-log/components/WorkoutSessionExercise.vue → features/exercise-library/constants/exercisePartIcons.ts`
- `features/workout-log/composables/useExerciseSelector.ts → features/exercise-library/composables/useExerciseCatalogSync.ts`
- `features/workout-log/composables/useExerciseSelector.ts → features/exercise-library/composables/useExerciseImageUpload.ts`
- `features/workout-log/composables/useExerciseSelector.ts → features/exercise-library/offline/mirrorRepository.ts`
- `features/workout-log/composables/useExerciseSelector.ts → features/exercise-library/offline/mirrorToItem.ts`
- `features/workout-log/composables/useWorkoutLog.ts → features/exercise-library/offline/pushQueue.ts`
- `features/workout-log/composables/useWorkoutSession.ts → features/exercise-library/composables/useExerciseCatalogSync.ts`
- `features/workout-log/offline/pushQueue.ts → features/exercise-library/offline/pushQueue.ts`

## 4. 循環依賴

檔案層級、排除 type-only import 後的強連通分量。

無。
