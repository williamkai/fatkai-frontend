# user 功能流程

來源檔案：

- `src/features/user/routes.ts`
- `src/features/user/api/index.ts`
- `src/features/user/composables/useUserProfile.ts`
- `src/features/user/composables/useUserModule.ts`
- `src/features/user/composables/useUserPreferences.ts`
- `src/features/user/composables/userDetailSession.ts`
- `src/features/user/composables/userPreferencesSession.ts`
- `src/features/user/composables/userModulesSession.ts`
- `src/features/user/views/UserProfileView.vue`
- `src/main.ts`（僅 `syncPersistedSession`）
- `src/stores/auth.ts`

## 概觀

使用者自我管理：個人資料、模組廣場（申請開通模組）、偏好設定（飲食搜尋關鍵字、筆記標籤快篩）、推播與離線同步開關。
路由：`/user/profile`（`requiresAuth`、`skipGenderGate`），單一頁面 `UserProfileView`，用 `el-tabs` 分成「基本資料」「模組廣場」「偏好設定」三個分頁，可由 `?tab=profile|modules|preferences` 指定。「偏好設定」分頁內嵌 `notification` 的推播開關與 `SyncSettingsForm`（離線同步）。
API：`GET /v1/users/me`、`PATCH /v1/users/me`、`GET /v1/users/modules`、`POST /v1/users/modules/{code}/apply`。
`user` 是被多個 feature 使用的來源：`userDetailSession`、`userPreferencesSession` 被 `main.ts`、`auth` store、`onboarding`、`diet-log`、`note` 等共用（見第 3 層依賴表）。

## 1. 載入個人資料（本機優先顯示）

```mermaid
sequenceDiagram
    participant F as UserProfileForm
    participant P as useUserProfile
    participant SNAP as profile_snapshot（Dexie）
    participant API as userAPI
    participant D as userDetailSession
    participant PR as userPreferencesSession
    participant S as auth store

    F->>P: onMounted → fetchProfile
    P->>SNAP: readProfileSnapshot(user_uuid)
    SNAP-->>P: 快照（有就先套進表單）
    P->>API: GET /v1/users/me
    alt 成功
        API-->>P: UserDetail
        P->>D: refreshTokenIfSessionDriftedOnUserDetail
        P->>D: applyUserDetailToAuthStore
        D->>S: mergeSessionUser（id、uuid、角色、暱稱、性別、active_modules）
        D->>SNAP: writeProfileSnapshot（best-effort）
        P->>PR: syncFromUserDetail（偏好設定寫入記憶體 + localStorage）
        P->>P: 用伺服器資料覆寫表單
    else 連不上伺服器
        Note over P: 已有快照顯示 → 安靜略過<br/>沒有快照 → 顯示「載入個人資料失敗」
    end
```

- `profile_snapshot` 是離線計算 BMR／TDEE 用的唯讀快取；寫入失敗只記錄，不阻塞 session 合併。
- `applyUserDetailToAuthStore` 只在回應帶 `active_modules` 時才更新，避免 `undefined` 蓋掉既有權限；性別取自 `profile.gender`，空字串視為 `null`。

## 2. 角色／模組與 session 不一致時換證

`getMe`、`updateMe` 回來後，都先比對 session 快照與伺服器資料，不同才換證。

```mermaid
flowchart TB
    start["拿到 UserDetail"] --> snap{"auth store 有 user？"}
    snap -- 否 --> end0["不處理"]
    snap -- 是 --> diff{"role_name 不同？"}
    diff -- 是 --> rf["authAPI.refresh()"]
    diff -- 否 --> nomod{"回應有帶 active_modules？"}
    nomod -- 否 --> end2["不比對模組<br/>（避免誤觸換證）"]
    nomod -- 是 --> mdiff{"模組集合不同？<br/>（正規化大小寫、順序無關）"}
    mdiff -- 否 --> end1["不換證"]
    mdiff -- 是 --> rf
    rf -- 成功 --> ok["refreshSuccess(user)<br/>Cookie 內 claims 與導覽列一致"]
    rf -- "result 為 false 或丟錯" --> warn["warning「權限已更新，請重新登入以同步憑證」<br/>呼叫端仍會 merge，但後續請求可能帶舊憑證"]
```

- 管理員在後台改了某使用者的角色或模組後，該使用者的 JWT claims 與 `UserInfo` 會落差；這是前端在已登入狀態下收斂落差的地方（對應後端的 permission epoch 機制，見後端 `05-cross-cutting.md`）。
- `main.ts` 的 `syncPersistedSession` 與 `onboarding` 也走這兩個函式。

## 3. 偏好設定的快取層級

```mermaid
flowchart LR
    ens["useUserPreferences.ensureLoaded()"] --> li{"已登入？"}
    li -- 否 --> clr["clearPreferencesSession()"]
    li -- 是 --> mem{"記憶體已載入<br/>且屬於目前 user_uuid？"}
    mem -- 是 --> done["直接使用"]
    mem -- 否 --> ls{"localStorage<br/>user_preferences:{uuid} 命中？"}
    ls -- 是 --> done
    ls -- 否 --> api["GET /v1/users/me → syncFromUserDetail"]
    api --> done
```

| 層級         | 位置                                                    | 清除時機                                                                              |
| ------------ | ------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 記憶體       | `preferencesState`（模組層 `ref`）+ `loadedForUserUuid` | 登出（`authStore.logout()` → `clearPreferencesSession()`）、`ensureLoaded` 發現未登入 |
| localStorage | `user_preferences:{user_uuid}`                          | 同上，只清「前一位載入者」的 key；移除失敗只記錄，不中斷登出                          |
| localStorage | `user_modules:{user_uuid}`（模組廣場清單）              | 登出**不會**清（`clearPreferencesSession` 只處理偏好設定），以 `user_uuid` 隔離       |

- 記憶體必須屬於**同一位**使用者才算命中，避免切換帳號後沿用前一位的偏好。
- 有快取時，即使這次 bootstrap 剛好連不上，也不浪費上次成功同步寫入的快取。
- 偏好欄位：`diet_log.search_keywords`（沒自訂就用預設關鍵字）、`note.tag_shortcuts`（沒有預設值，空陣列代表隱藏快篩列）。儲存前會去空白、去重、限長度與數量。

## 4. 儲存個人資料

```mermaid
sequenceDiagram
    participant F as UserProfileForm
    participant P as useUserProfile
    participant API as userAPI

    F->>P: saveProfile()
    P->>P: 三大營養素比例總和必須為 100%
    alt 不等於 100
        P-->>F: warning「三大營養素比例總和必須為 100% (當前: N%)」
    else
        P->>API: PATCH /v1/users/me（birthday 空字串轉 null）
        API-->>P: UserDetail
        P->>P: 換證檢查 → merge auth store → syncFromUserDetail
        P-->>F: success「個人資料更新成功」
    end
```

- 表單欄位：暱稱、目的、性別、生日、三大營養素比例（預設 50／20／30）、目標類型（預設 `maintain`）、熱量偏移、目標體重。
- `autoFetchOnMount: false` 讓 `onboarding` 父層自己決定載入時機。

## 5. 模組廣場

```mermaid
sequenceDiagram
    participant Q as UserModuleSquare
    participant M as useUserModule
    participant C as localStorage 快取
    participant API as userAPI

    Q->>M: onMounted → fetchModules
    M->>C: readModulesCache（有就先顯示）
    M->>API: GET /v1/users/modules
    alt 成功
        API-->>M: AvailableModule[]
        M->>C: writeModulesCache
    else 連不上且有快取
        Note over M: 安靜保留快取
    else 其他錯誤
        M->>M: 清空列表並提示
    end
    Q->>M: applyModule(code, name)
    M->>Q: 確認框「確定要申請開通…嗎？」
    M->>API: POST /v1/users/modules/{code}/apply
    API-->>M: 申請結果
    M-->>Q: success（後端 detail 或「申請已送出，請靜候管理員審核」）後重抓清單
```

- 申請只是**送出申請**，開通由管理員在後台審核（`admin` 的模組頁）；開通後 `active_modules` 的落差靠第 2 節的換證收斂。
- `applyingModuleCode` 同一時間只允許一個申請進行。

## 觀察

- `user` 的 `session` 檔案（`userDetailSession`、`userPreferencesSession`）以**模組層級單例**保存記憶體狀態，不是 Pinia store，也不在 `stores/` 目錄；它們被 `auth` store 反向 import（`clearPreferencesSession`），這是第 3 層依賴圖中 `stores → feature composables` 那條邊的來源。
- 文件宣稱的「大頭貼、密碼」在 `user/api` 看不到對應端點，見待確認。

## 待確認

- `README.md` 與 `docs/FEATURES.md` 提到大頭貼與密碼功能，但 `src/features/user` 內只有 `types/index.ts` 出現 password／avatar 關鍵字，沒有對應的 API 呼叫或畫面；其他 feature 是否提供未搜尋。
- `UserProfileForm.vue`、`UserModuleSquare.vue`、`UserDietSearchKeywordsForm.vue`、`UserNoteTagShortcutsForm.vue`、`SyncSettingsForm.vue` 的畫面細節未讀；`SyncSettingsForm` 的邏輯屬離線子系統，見[第 5 層](../05-cross-cutting.md) §4。
- `useDietGoalHints`、`useDietSearchKeywordsEditor`、`useNoteTagShortcutsEditor` 只讀了檔名與 `userPreferencesSession` 中對應的 normalize 函式，編輯器本身的儲存流程（是否呼叫 `PATCH /v1/users/me`）未讀。
- `UserDetail`、`UserPreferences` 的完整欄位未讀 `types/index.ts`。
