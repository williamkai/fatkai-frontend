# 第 5 層：橫切關注點總覽

來源檔案：`src/core/http/request.ts`、`src/core/http/handlingErrors.ts`、`src/core/ui/appErrorFeedback.ts`、`src/main.ts`、`src/stores/auth.ts`、`src/stores/serverAvailability.ts`、`src/features/auth/composables/useLoginFlow.ts`、`src/features/auth/composables/useGoogleCallbackFlow.ts`、`src/features/auth/composables/redirectAfterAuthLogin.ts`、`src/offline/mode/useModuleSyncMode.ts`、`src/offline/sync/syncOrchestrator.ts`、`src/offline/sync/useAppBootstrapSync.ts`、`src/offline/storage/localMirrorOwnership.ts`、`src/composables/useCrossTabIdentityGuard.ts`、`src/router/index.ts`、`src/features/chat/composables/useChatRoom.ts`、`src/features/notification/composables/usePushNotifications.ts`、`src/features/notification/api/index.ts`、`public/push-sw.js`、`vite.config.ts`。

## 1. 登入流程

帳密登入與 Google OAuth 最後都收斂到「先交接本機資料所有權、再翻登入狀態、再導頁」。

```mermaid
sequenceDiagram
    participant U as 使用者
    participant L as useLoginFlow
    participant T as Turnstile widget
    participant A as authAPI
    participant O as ensureLocalMirrorOwnership
    participant S as auth store
    participant R as Router

    U->>T: 完成人機驗證
    T-->>L: turnstileToken
    U->>L: 送出帳密
    L->>A: POST /v1/auth/login（帶 turnstile_token）
    A-->>L: TokenPayload（Set-Cookie 由瀏覽器處理）
    L->>O: ensureLocalMirrorOwnership(user_uuid)
    Note over O: 與上次登入者不同 → 清空 Dexie 全部資料表<br/>並重置同步偏好；同一人則原封不動
    O-->>L: 完成
    L->>S: loginSuccess（只存 user，不存 JWT）
    Note over S: isLoggedIn 翻 true 才會觸發<br/>useAppBootstrapSync 的 watch
    L->>R: redirectAfterAuthLogin
    Note over R: 性別已填 → home<br/>否則 → OnboardingIntro
```

```mermaid
sequenceDiagram
    participant U as 使用者
    participant L as useAuth.googleLogin
    participant G as Google
    participant C as useGoogleCallbackFlow
    participant A as authAPI

    U->>L: 按下 Google 登入
    L->>A: GET /v1/auth/google/login
    A-->>L: authorization_url + state
    L->>L: sessionStorage['google_oauth_state'] = state
    L->>G: window.location.href = authorization_url
    G-->>C: 導回 /auth/google/callback?code&state
    C->>C: 缺 code／state，或 state 與 sessionStorage 不符 → 失敗，2 秒後回 /login
    C->>A: POST /v1/auth/google/callback
    A-->>C: TokenPayload
    C->>C: 與帳密登入相同：ownership → loginSuccess → 導頁
```

- 「先 ownership 再 `loginSuccess`」是刻意的順序：如果先翻 `isLoggedIn`，背景同步會在清空完成前啟動，可能把舊使用者殘留的本機草稿推到新帳號（程式碼註解引用 F01 競態）。
- `authStore.logout()` **不會**清 `william-local-mirror-owner` 這個 key，所以同一人登出再登入時本機資料保留，只有換人才重置。

## 2. 換證與強制登出

`request.ts` 的 response 攔截器。後端以錯誤碼區分情境，前端依碼走不同路徑。

```mermaid
sequenceDiagram
    participant X as 多個並行請求
    participant I as 攔截器
    participant T as authTransport<br/>（無攔截器）
    participant API as 後端
    participant S as auth store

    X->>API: 請求 A、B、C
    API-->>I: 401 AUTH_TOKEN_EXPIRED（A、B、C）
    I->>I: A 設 _retry 並開始換證<br/>B、C 進 requestsQueue 等待
    I->>I: navigator.locks 跨分頁排他鎖（S6）
    alt 別的分頁 10 秒內剛換證成功
        I->>API: 不呼叫 refresh，Cookie 已是新的，直接重送 A、B、C
    else 需要換證
    I->>T: POST /v1/auth/refresh
    alt 換證成功
        T-->>I: 新 UserInfo（Cookie 已由 Set-Cookie 更新）
        I->>S: onRefreshSuccess → refreshSuccess(user)
        I->>API: 重送 A、B、C
    else 暫時性失敗（5xx 或無回應）
        I-->>X: 只讓這批請求失敗<br/>保留 session，下次請求再換證
    else 換證確定失敗（4xx／業務失敗）
        I-->>X: 佇列全部 reject
        I->>T: POST /v1/auth/logout（失敗也繼續）
        I->>S: onAuthFail → logout() → /login?expired=1
    end
    end
```

| 情境                            | 前端行為                                                                                                                                                                                                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AUTH_TOKEN_EXPIRED` 且尚未重試 | 進入換證流程；同時只有一個換證請求，其餘排隊，成功後以回傳的 `UserInfo` 取代 Pinia user 並重送                                                                                                                                                                                         |
| 跨分頁換證（S6）                | 後端每個 refresh token 只能用一次。多個分頁同時到期時，`navigator.locks`（鎖名 `fatkai-auth-refresh`）讓換證排隊；拿到鎖後若 `localStorage` 的 `william-last-token-refresh-at` 在 10 秒內，代表別的分頁剛換成功，直接重送原請求而不再 `POST /refresh`。沒有 Web Locks 時退回單分頁行為 |
| `AUTH_TOKEN_EXPIRED` 但已重試過 | 視為換到的憑證立刻又失效（極窄邊界），強制登出並導回登入                                                                                                                                                                                                                               |
| `AUTH_TOKEN_INVALID`            | 憑證本身無效：提示「憑證無效，請重新登入」（同一波並行失效只提示一次）→ 清伺服器 session → 登出                                                                                                                                                                                        |
| `AUTH_FAILED` 且 HTTP 401       | Cookie 全失效（無 refresh）：清伺服器 session → 登出。**例外**：`/v1/auth/login`、`/v1/users/register`、`/v1/auth/complete-registration`、`/v1/auth/resend-verification`、`/v1/auth/google/callback` 的 `AUTH_FAILED` 是預期業務錯誤，不清 session                                     |
| 其他錯誤                        | 轉成 `AppError` 並經 `handleError` 顯示全域提示                                                                                                                                                                                                                                        |

同一波並行的強制登出共用一個 `forcingReLoginPromise`；用 `finally` 重置，下一次新 session 才能再觸發。

## 3. 錯誤回饋只顯示一次

```mermaid
flowchart TB
    err["Axios 錯誤"] --> he["handleError（全域）"]
    he --> silent{"錯誤碼在 SILENT_CODES？<br/>RES_NOT_FOUND／AUTH_TOKEN_EXPIRED／AUTH_FAILED"}
    silent -- 是 --> h0["不提示，handled = false"]
    silent -- 否 --> noresp{"完全沒有回應？"}
    noresp -- 是 --> pwa{"PWA standalone？"}
    pwa -- 是 --> h1["不提示，handled = false<br/>交給呼叫端顯示「已存本機」"]
    pwa -- 否 --> h2["對話框「無法連線到伺服器」<br/>handled = true"]
    noresp -- 否 --> h3["依錯誤碼 ElMessage<br/>handled = true（見 handlingErrors.ts）"]
    h0 --> app["AppError{message, code, status, handled}"]
    h1 --> app
    h2 --> app
    h3 --> app
    app --> comp["composable catch"]
    comp --> show["showComposableApiErrorToast"]
    show --> chk{"handled？"}
    chk -- 是 --> none["不再提示"]
    chk -- 否 --> toast["補一則 ElMessage<br/>（連不上且無錯誤碼時改用中文備援訊息）"]
```

- `MODULE_UNAVAILABLE` 的提示有 30 秒節流，避免背景同步連續多支 API 時連跳多則。
- 非 `AppError`（例如 IndexedDB／Dexie 的原生錯誤）不走 `showComposableApiErrorToast`，另有 `appErrorFeedback.ts` 內的函式處理，避免使用者看不到失敗提示。

## 4. 離線模式三態

`useModuleSyncMode(moduleCode)` 決定每個模組走線上 API 還是本機鏡像（Dexie）。

```mermaid
stateDiagram-v2
    [*] --> local_only_forced: 沒有該模組權限
    [*] --> synced: 有權限，且非 PWA standalone
    [*] --> local_only_by_choice: 有權限、PWA standalone、同步開關關閉
    [*] --> synced: 有權限、PWA standalone、同步開關開啟

    local_only_forced: local_only_forced<br/>只存本機、完全不打後端
    local_only_by_choice: local_only_by_choice<br/>有權限但使用者關閉同步
    synced: synced<br/>走線上 API／pull sync

    local_only_by_choice --> synced: 使用者開啟同步<br/>（一次單向本機→伺服器回填推送）
    synced --> local_only_by_choice: 使用者關閉同步
```

讀取要不要走本機鏡像（`shouldReadLocalMirror`）是下列任一成立：

```mermaid
flowchart LR
    a["isLocalOnly<br/>（mode 不是 synced）"] --> r(["讀本機鏡像"])
    b["shouldUseLocalMirror<br/>（裝置偏好 + PWA standalone）"] --> r
    c["PWA standalone<br/>且有權限<br/>且 API 目前連不上"] --> r
```

- 一般瀏覽器分頁只要有權限就**一律**是 `synced`，不看同步開關，因為本機儲存只有已安裝 PWA 才有正當理由持有。
- Finance 用的是 Local-Only 模式（`local_only_forced` 為多數帳號預設），搭配路由 meta `allowPwaLocalOnlyFallback` 讓 PWA 裝置沒權限也能進頁面；其他 Local Mirror 模組為體態紀錄、飲食紀錄、健身紀錄、食物庫、動作庫（`README.md`）。
- 筆記與圖片轉換沒有離線功能。

## 5. 背景同步

`syncOrchestrator.checkAndSyncAllModules()` 是全站唯一自動觸發背景同步的地方。

```mermaid
flowchart TB
    trig["觸發：App 掛載／連線恢復／<br/>isLoggedIn 由否轉是／<br/>伺服器不可用時每 10 分鐘重試"] --> lock{"已有進行中的檢查？"}
    lock -- 是 --> share["共用同一個 promise"]
    lock -- 否 --> chk0{"已登入？<br/>且為 PWA standalone<br/>（或有不需 PWA 的模組）"}
    chk0 -- 否 --> skip["略過"]
    chk0 -- 是 --> st["GET /v1/sync/status（跨模組 checkpoint）"]
    st -- 連不上 --> down["markServerUnavailable"]
    st -- 成功 --> up["markServerAvailable"]
    up --> loop["逐一處理 modules"]
    loop --> g1{"已註冊 registerModuleSync？<br/>同步開關開？<br/>仍有模組權限？"}
    g1 -- 否 --> next["跳過此模組"]
    g1 -- 是 --> rep["ensureRepaired（Finance 分類斷鏈修復）"]
    rep --> push["pushPending：先推本機草稿<br/>（client_uuid 保證冪等）"]
    push --> nd{"networkDown？"}
    nd -- 是 --> down2["markServerUnavailable，略過 pull"]
    nd -- 否 --> sub["逐子資源：<br/>一次性全量重拉（尚未修復且無草稿）<br/>或游標落後才 syncFromServer"]
```

- 順序是**先 push 後 pull**，伺服器永遠權威：避免拉下來的舊資料蓋掉剛推上去、鏡像裡還沒反映的內容。
- 單一模組失敗不擋其他模組；pull 階段連不上也會降級 `isServerAvailable`，讓重試計時器啟動。
- 防重入：`useAppBootstrapSync` 有掛載、連線恢復、登入轉換、重試計時器四條互不協調的觸發路徑，用單例 promise 避免 `sync_meta` 游標交錯讀寫。
- 各 feature 在自己的 `offline/registerSync.ts` 呼叫 `registerModuleSync()` 自行註冊，由 `routes.ts` 以 side-effect import 觸發；`offline/` 層本身不 import feature 的 push／pull 函式。dev 模式下漏註冊會 `console.warn` 一次，production 則靜默略過。

## 6. 即時通訊與推播

```mermaid
sequenceDiagram
    participant UI as 聊天室畫面
    participant C as useChatRoom
    participant WS as 後端 WebSocket
    participant SW as Service Worker<br/>（push-sw.js）
    participant N as usePushNotifications
    participant API as 後端 REST

    UI->>C: connect(password?)
    C->>WS: new WebSocket(/v1/chat/rooms/:id/ws?password=…)
    WS-->>C: joined 事件 → 才拉歷史訊息與成員
    WS-->>C: 即時訊息；error 事件只提示不斷線
    WS--xC: close(code)
    Note over C: 依 close code 設 connectionState 並提示<br/>見下表

    UI->>N: 開啟推播
    N->>N: Notification.requestPermission()
    N->>API: GET /v1/options/（取 vapid_public_key）
    N->>SW: pushManager.subscribe(applicationServerKey)
    N->>API: POST /v1/notifications/subscriptions
    API-->>SW: （使用者離開時）Web Push
    SW->>SW: showNotification；點擊時開啟或聚焦對應頁面
```

| WebSocket close                            | 前端狀態與提示                                                                         |
| ------------------------------------------ | -------------------------------------------------------------------------------------- |
| 4001（`CHAT_WS_CLOSE_BANNED`）             | `banned`，「您已被移出此聊天室」                                                       |
| 4002（`CHAT_WS_CLOSE_PASSWORD_INCORRECT`） | `password_required`，「密碼錯誤」                                                      |
| 1008                                       | 連線中 → `password_required`；已連線 → `closed`，並探測 session（可能是 token 被撤銷） |
| 1013                                       | `closed`，「連線人數已滿或操作過於頻繁」                                               |
| 1001                                       | `closed`，「此聊天室已被房主刪除」                                                     |
| 1000 或其他                                | `closed`；非 1000 且非連線中時提示「已離開聊天室」                                     |

聊天室密碼放在 WebSocket URL 的 query string，是程式碼註解中明講的「已知風險並刻意接受」（瀏覽器原生 `WebSocket` 無法帶自訂 header）；決策紀錄在後端 repo 的 `docs/decisions/known-design-decisions.md`。

## 7. 前端專屬防護

| 機制              | 做什麼                                                                                                                                                          | 位置                          |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| 跨分頁身分防護    | 監聽 `storage` 事件；別的分頁讓 `william-auth-store` 的 `user_uuid` 變成不同使用者（或登出），本分頁 `window.location.reload()`，讓守衛依最新身分重導           | `useCrossTabIdentityGuard.ts` |
| 舊 chunk 防護     | PWA `autoUpdate` 讓新 SW 立即接管，已開分頁的懶載入路由仍對舊雜湊檔名發 fetch；`router.onError` 以關鍵字辨識 `dynamically imported module` 類錯誤並整頁重新載入 | `router/index.ts`             |
| 最新結果保護      | `useBaseList` 的 `fetchGen`：快速換頁／搜尋時丟棄過期回應                                                                                                       | `useBaseList.ts`              |
| 離線 session 保留 | `syncPersistedSession` 失敗時保留 persisted 快取，不登出                                                                                                        | `main.ts`                     |

## 觀察

- 前端有**兩條**會觸發登出的路徑，行為刻意不同：使用者主動登出先呼叫 `authAPI.logout()`（README：先打 API 再清 store）；401／過期路徑則「優先離開受保護頁面」，即使 `/v1/auth/logout` 失敗也照樣清前端（`request.ts` 註解提到與主動登出的 fail-closed 刻意不同）。
- 重新整理後 `isServerAvailable` 一律從 `true` 開始，靠下一次真實 API 呼叫證明；與 `localStorage` 持久化的同步開關不同。
- `handleError` 在 PWA standalone 無回應時回傳 `false`、不跳對話框，把「已存本機」的提示責任交給各模組，這是 `handled` 旗標語意的另一個用法。

## 待確認

- 使用者主動登出的完整順序見 [auth 功能流程](./features/auth.md) 第 4 節。
- 推播流程只讀到 `usePushNotifications.ts` 前約 120 行與 `push-sw.js` 前 30 行；取消訂閱、權限被拒絕、`notificationclick` 的完整分支未逐行核對。
- 筆記留言的 WebSocket（`useNoteComments.ts`）未讀，未納入第 6 節。
- 第 5 節圖中「伺服器不可用時每 10 分鐘重試」來自 `SERVER_RECOVERY_RETRY_INTERVAL_MS = 600000`。
- `syncSettings` 與 `localMirrorPreference` 的 `persist` 設定只看到 `pick`，未確認其 localStorage key 與 storage 種類。
- 各 feature 的 pull／push 細節（游標分頁、衝突處理、`blocked` 狀態）見 `docs/offline-sync-status.md` 與 `docs/local-mirror-sync-design.md`，本層只畫跨模組共通骨架。
