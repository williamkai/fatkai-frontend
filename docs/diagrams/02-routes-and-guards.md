# 第 2 層：路由地圖與守衛決策

來源檔案：`src/router/index.ts`、`src/router/navigationGuard.ts`、`src/features/*/routes.ts`（auth、onboarding、home、analytics、body-metric、chat、date-invite、diet-log、exercise-library、finance、food-library、image-transform、life-calculator、note、user、workout-log、admin）、`src/stores/auth.ts`、`src/layouts/`（目錄列表）、`README.md`（Route meta 表）。

## 1. 路由樹

`router/index.ts` 的部分路由結構，各 feature 的 `routes.ts` 展開進對應 Layout 底下；目前圖與存取條件表尚未涵蓋 `coaching`、`food-recommendation` 的路由。

```mermaid
flowchart LR
    root(["Router"])

    subgraph main["/ → MainLayout（頂部導覽 + 頁尾 + 底部分頁列）"]
        home["home：/、/hub、/about、<br/>/articles、/articles/:id、/guide/*"]
        analytics["/analytics"]
        food["/food-library"]
        exercise["/exercise-library"]
        diet["/diet-log"]
        workout["/workout-log"]
        body["/body-metric"]
        user["/user/profile"]
        note["/note、/note/create、<br/>/note/:id、/note/:id/edit<br/>（NoteLayout 巢狀）"]
        finance["/finance"]
        chat["/chat、/chat/:roomId"]
        life["/life-calculator"]
        date["/date-invites、<br/>/date-invites/create、/date-invites/:id"]
        img["/image-transforms、<br/>/image-transforms/:id"]
    end

    subgraph adm["/admin → AdminLayout<br/>requiresAuth + allowedRoles: ADMIN"]
        admin["users、roles、modules、files、foods、<br/>exercises、image-transform、<br/>test-email、notes/pending"]
    end

    subgraph auth["AuthLayout"]
        login["/login、/register、/verify、<br/>/resend-verification、<br/>/auth/google/callback"]
    end

    subgraph onb["/welcome-profile → BlankLayout<br/>requiresAuth"]
        onboarding["intro、profile、body、sync-preference"]
    end

    guest["/date-invites/guest<br/>訪客回覆頁（免登入）"]
    catch["/:pathMatch(.*)* → redirect /"]

    root --> main
    root --> adm
    root --> auth
    root --> onb
    root --> guest
    root --> catch
```

- `/admin` 預設 `redirect` 到 `/admin/users`；後台各子路由只有 `title`，`requiresAuth` 與 `allowedRoles` 由父層提供，靠 `mergeRouteMetaFromMatched` 合併。
- 路由全部以 `() => import(...)` 懶載入。部署後若舊 chunk 檔名消失，`router.onError` 會偵測 `Failed to fetch dynamically imported module` 類錯誤並整頁重新載入（見[第 5 層](./05-cross-cutting.md)）。
- 子路由順序若調整，可能影響多筆規則同時匹配時的優先權（`router/index.ts` 註解）。

## 2. 各路由的存取條件

`✓` 為 meta 明確寫出。`模組` 欄的 `∧` 代表 `requiredModulesAll`（全部都要）、`∨` 代表 `requiredModulesAny`（任一個即可）。管理員（`UserRole.ADMIN`）在 `hasModule` 內一律視為擁有所有模組。

| 路由                                            | 登入      | 僅訪客 | 模組                                        | 略過守衛旗標                                               |
| ----------------------------------------------- | --------- | ------ | ------------------------------------------- | ---------------------------------------------------------- |
| `/`、`/hub`、`/about`、`/articles*`、`/guide/*` |           |        |                                             |                                                            |
| `/login`、`/register`、`/resend-verification`   |           | ✓      |                                             |                                                            |
| `/verify`                                       |           |        |                                             |                                                            |
| `/auth/google/callback`                         |           |        |                                             | `skipGenderGate`                                           |
| `/welcome-profile/intro`、`/profile`、`/body`   | ✓（父層） |        |                                             | `skipGenderGate`                                           |
| `/welcome-profile/sync-preference`              | ✓（父層） |        |                                             | `skipGenderGate`、`skipSyncPreferenceGate`                 |
| `/user/profile`                                 | ✓         |        |                                             | `skipGenderGate`                                           |
| `/analytics`                                    | ✓         |        | ∨ `DIET_LOG`、`WORKOUT_LOG`                 |                                                            |
| `/body-metric`                                  | ✓         |        | `BODY_METRIC`                               |                                                            |
| `/food-library`                                 | ✓         |        | `FOOD_LIB`                                  |                                                            |
| `/exercise-library`                             | ✓         |        | `EXERCISE_LIB`                              |                                                            |
| `/diet-log`                                     | ✓         |        | ∧ `DIET_LOG`、`BODY_METRIC`、`FOOD_LIB`     |                                                            |
| `/workout-log`                                  | ✓         |        | ∧ `WORKOUT_LOG`、`EXERCISE_LIB`             |                                                            |
| `/note*`                                        | ✓         |        | `NOTE`                                      |                                                            |
| `/finance`                                      | ✓         |        | `FINANCE`                                   | `allowPwaLocalOnlyFallback`（PWA standalone 沒權限也放行） |
| `/chat`、`/chat/:roomId`                        | ✓         |        | 無（建立聊天室需 `CHAT`，由後端／畫面判斷） |                                                            |
| `/life-calculator`                              | ✓         |        |                                             |                                                            |
| `/date-invites`、`/create`、`/:id`              | ✓         |        | `DATE_INVITE`                               |                                                            |
| `/date-invites/guest`                           |           |        |                                             | `skipGenderGate`、`skipSyncPreferenceGate`                 |
| `/image-transforms*`                            | ✓         |        | `IMAGE_TOON`                                |                                                            |
| `/admin/*`                                      | ✓（父層） |        |                                             | `allowedRoles: [ADMIN]`（父層）                            |

## 3. 守衛決策流程

`router.beforeEach` 先 `mergeRouteMetaFromMatched` 合併所有 matched 層的 meta，再交給純函式 `evaluateRouteAccess`。**檢查順序固定，先命中的先導向。**

```mermaid
flowchart TB
    start(["進入路由 to"]) --> merge["合併 matched 每層 meta"]
    merge --> c1{"requiresAuth<br/>且未登入？"}
    c1 -- 是 --> r1["導向 /login<br/>提示「請先登入」"]
    c1 -- 否 --> c2{"requiresGuest<br/>且已登入？"}
    c2 -- 是 --> r2["導向 /（無提示）"]
    c2 -- 否 --> c3{"已登入、無 skipGenderGate、<br/>且性別為空？"}
    c3 -- 是 --> r3["導向 /welcome-profile/intro"]
    c3 -- 否 --> c4{"已登入、無 skipSyncPreferenceGate、<br/>性別已設、PWA standalone、<br/>且尚未完成同步偏好精靈？"}
    c4 -- 是 --> r4["導向 /welcome-profile/sync-preference"]
    c4 -- 否 --> c5{"有 allowedRoles 但<br/>角色不在名單？"}
    c5 -- 是 --> r5["導向 /<br/>提示「權限不足」"]
    c5 -- 否 --> c6{"hasRequiredModules 為 false？<br/>（requiredModule／All／Any）"}
    c6 -- 是 --> r6["導向 /<br/>對話框「尚未開通此模組權限」"]
    c6 -- 否 --> ok(["放行"])
```

`hasRequiredModules` 內，`requiredModule` 沒權限時，只有 `meta.allowPwaLocalOnlyFallback && isPwaStandalone` 才會放行（目前僅 Finance）。同一個函式也供導覽選單（`useMenuGroups`）決定項目可見性，所以選單與路由對「看不看得到」的判斷是同一份邏輯。

## 4. 登入後的導向狀態

三道「導去別處」的閘門如何銜接，以已登入使用者為例。

```mermaid
stateDiagram-v2
    [*] --> 一般頁面: 性別已設、非 PWA
    [*] --> 初次設定: 性別為空（性別閘門）
    初次設定 --> 一般頁面: 填完基本資料（非 PWA）
    初次設定 --> 同步偏好精靈: 填完基本資料（PWA standalone）
    一般頁面 --> 同步偏好精靈: PWA standalone 且尚未完成精靈
    同步偏好精靈 --> 一般頁面: 完成精靈
    一般頁面 --> [*]
```

- 性別閘門的條件是「已登入且 `gender` 去掉空白後為空」，作用於**所有**沒有 `skipGenderGate` 的路由，包含沒有 `requiresAuth` 的公開頁（例如首頁、`/verify`），所以剛註冊還沒填性別的使用者逛首頁也會被導去初次設定。
- 同步偏好閘門刻意排在性別閘門之後，且要求「性別已設」，避免兩道閘門互搶導向（`navigationGuard.ts` 註解）。

## 觀察

- 守衛只做**顯示層**把關：權限資料來自 persisted 的 `UserInfo`（`active_modules`），`main.ts` 的 `getMe` 背景同步會校正；真正的授權由後端每支 API 負責。
- `/chat` 兩條路由只要求登入；`README.md` 寫「建立聊天室需 `CHAT`」，這個檢查不在路由 meta，而是在畫面／後端。
- `/user/profile` 與 `/welcome-profile/*` 都 `skipGenderGate`，所以性別為空的使用者能到的頁面只有這幾個加上 callback 與訪客頁。
- `/verify` 刻意不加 `requiresGuest`（註解：已登入的人點信中連結也要能完成驗證），但也因此沒有 `skipGenderGate`。

## 待確認

- `home/routes.ts` 與 `note/routes.ts` 子路由的 meta 只用 grep 確認沒有 `requiresAuth`／模組欄位（`note` 的限制來自父層），沒有逐條讀 `title`／`description`。
- 導覽選單的分群與哪些項目顯示在底部分頁列，屬 `config/navigation/menuConfig.ts` 與 `useMenuGroups.ts`，本層未涵蓋。
- `AdminLayout` 的側邊選單內容未讀。
