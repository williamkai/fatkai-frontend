# auth 功能流程

來源檔案：

- `README.md`
- `src/features/auth/routes.ts`
- `src/features/auth/api/index.ts`
- `src/features/auth/composables/useAuth.ts`
- `src/features/auth/composables/useLoginFlow.ts`
- `src/features/auth/composables/useRegistrationFlow.ts`
- `src/features/auth/composables/useCompleteRegistration.ts`
- `src/features/auth/composables/useResendVerificationFlow.ts`
- `src/features/auth/composables/useGoogleCallbackFlow.ts`
- `src/features/auth/composables/redirectAfterAuthLogin.ts`
- `src/features/auth/composables/loadTurnstileScript.ts`
- `src/features/auth/views/LoginView.vue`（僅 Turnstile 相關行）
- `src/stores/auth.ts`
- `src/core/http/request.ts`（僅與 auth 相關段落）
- `src/offline/storage/localMirrorOwnership.ts`

## 概觀

登入、註冊、Email 驗證、重發驗證信、Google OAuth、登出。路由都掛在 `AuthLayout`：`/login`、`/register`、`/resend-verification` 為 `requiresGuest`；`/verify` 與 `/auth/google/callback` 不限登入狀態（`/auth/google/callback` 另有 `skipGenderGate`）。
憑證只在 HttpOnly Cookie；Pinia 的 `auth` store 只持久化 `user`（localStorage key `william-auth-store`），不保存 JWT。
API：`POST /v1/auth/login`、`/v1/auth/refresh`、`/v1/users/register`、`/v1/auth/complete-registration`、`/v1/auth/resend-verification`、`/v1/auth/logout`、`GET /v1/auth/google/login`、`POST /v1/auth/google/callback`。
換證與強制登出的攔截器流程見[第 5 層](../05-cross-cutting.md) §2；帳密與 Google 登入的共通尾段（ownership → `loginSuccess` → 導頁）見同文件 §1。這份只補各流程獨有的部分。

## 1. 註冊與 Email 驗證（驗證後由本人設定密碼）

```mermaid
sequenceDiagram
    participant U as 使用者
    participant R as useRegistrationFlow
    participant A as useAuth
    participant BE as 後端
    participant M as 使用者信箱
    participant C as useCompleteRegistration

    U->>R: 填帳號、信箱 + 完成 Turnstile（沒有密碼欄位）
    R->>R: 表單驗證；沒有 turnstileToken → warning「請先完成人機驗證」
    R->>A: register({ username, email, turnstile_token })
    A->>BE: POST /v1/users/register
    alt 失敗
        R->>R: 重置 Turnstile
    else 成功
        R-->>U: 對話框「已寄驗證信，請點連結並設定登入密碼」
        Note over R: 對話框怎麼關閉都前往 /login
        BE-->>M: 驗證信（含 token 連結）
    end
    U->>C: 點信中連結 → /verify?token=…
    C->>C: 沒有 token → invalid-link「無效的驗證連結：缺少驗證碼」
    C-->>U: 顯示「設定登入密碼」表單（進頁面不會自動呼叫 API）
    U->>C: 輸入並確認密碼
    C->>A: completeRegistration({ token, password })
    A->>BE: POST /v1/auth/complete-registration
    alt 成功
        C-->>U: 「註冊完成」並倒數 5 秒後 router.push /login
    else 401 連結無效或已過期
        C-->>U: invalid-link，提供「重新發送驗證信」
    else 409 信箱或帳號已被使用
        C-->>U: rejected，顯示後端說明，無法重試
    else 422 密碼不符規則 或 連線／伺服器暫時失敗
        C-->>U: 留在表單，保留已輸入的密碼並顯示原因
    end
```

- 註冊成功**沒有 `loginSuccess`**：帳號要先驗證信箱並設定密碼才能登入，註冊後一律導向 `/login`。
- 為什麼密碼不在註冊時設定（S3）：驗證信只證明「信箱主人點了連結」。若密碼由發起註冊的人在註冊時決定，他人可用你的 Email 預先建立「密碼由他設定」的帳號，你點了驗證信就替他完成。現在密碼一律由持有連結的本人在連結頁設定。
- `completeRegistration` 刻意不用 `showComposableApiErrorToast`，結果畫面由 `CompleteRegistrationView` 呈現，只 `console.warn`，避免重複提示；回傳 `CompleteRegistrationResult`（success／invalid-link／rejected／retryable）。
- `/verify` 刻意不加 `requiresGuest`：已登入的人（例如另一個帳號）點連結也要能完成註冊。
- `request.ts` 的 `AUTH_FAILED_SKIP_SESSION_RESET_SUFFIXES` 含 `/v1/auth/complete-registration`：連結無效的 401 是預期業務錯誤，不清既有 session。

## 2. 重發驗證信

```mermaid
stateDiagram-v2
    [*] --> 填寫: 進入 /resend-verification
    填寫 --> 送出中: 表單驗證 + Turnstile 通過
    送出中 --> 已寄出: resendVerification 成功（isSent = true）
    送出中 --> 填寫: 失敗，重置 Turnstile
    已寄出 --> [*]: 顯示說明區塊，不再 toast
```

## 3. Turnstile 載入

登入、註冊、重發驗證信共用 `loadTurnstileScript()`。

```mermaid
flowchart TB
    call["loadTurnstileScript()"] --> w{"window.turnstile 已存在？"}
    w -- 是 --> ok["resolve"]
    w -- 否 --> p{"模組層 loadPromise 已存在？"}
    p -- 是 --> share["共用同一個 promise"]
    p -- 否 --> ex{"DOM 內已有同網址 script？"}
    ex -- 是 --> st["依 data-turnstile-load-state<br/>等待 load／error"]
    ex -- 否 --> add["新增 script（async、defer）<br/>來源 challenges.cloudflare.com/turnstile/v0/api.js"]
    add -- onload --> ok
    add -- onerror --> fail["移除 script、loadPromise = null、reject<br/>下次呼叫可真正重試"]
    st -- error --> fail
```

- 失敗路徑必須把 `loadPromise` 重置為 `null`，是 `AGENTS.md` 對模組層級單例 promise 的硬性規則；否則暫時性失敗後無法重試。

## 4. 登出

```mermaid
sequenceDiagram
    participant U as 使用者
    participant A as useAuth.logout
    participant P as usePushNotifications
    participant BE as 後端
    participant S as auth store

    U->>A: 登出
    A->>P: disable({ showFeedback: false })
    Note over A,P: 必須在 Cookie 被清掉之前：<br/>取消訂閱的 API 需要目前帳號的憑證
    alt 無法確認訂閱已清除
        A->>U: 確認框「推播訂閱尚未清除。仍要登出嗎？」
        U-->>A: 返回 → 結束，不登出
    end
    A->>BE: POST /v1/auth/logout
    alt result 為 false
        A-->>U: error「登出尚未完成，請稍後再試」，不清 store
    else 成功
        A->>S: logout()：user = null + clearPreferencesSession()
        A-->>U: success「已登出」
        A->>A: window.location.href = '/login'
    end
```

- **先打 API、後清 store**：後端撤銷失敗時使用者仍保持登入，這是 fail-closed 行為，與 401／過期路徑（優先離開受保護頁面，即使 `/v1/auth/logout` 失敗也清前端）刻意不同。
- 登出用 `window.location.href` 整頁導向，而不是 `router.push`，因此記憶體中的狀態（Pinia、`pendingRoomPassword`、各 composable 單例）會一併重置。
- `authStore.logout()` **不會**清 `william-local-mirror-owner`，同一人再登入時本機資料保留；換人登入才在 `ensureLocalMirrorOwnership` 清空。

## 5. Google OAuth 的額外檢查

登入 → callback 流程見[第 5 層](../05-cross-cutting.md) §1。獨有的檢查如下：

| 位置                    | 檢查                                                                                                              |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `useAuth.googleLogin`   | `authorization_url` 的 origin 必須是 `https://accounts.google.com`，否則「Google 登入失敗：驗證位址異常」，不跳轉 |
| `useAuth.googleLogin`   | 跳轉前把 `state` 存進 `sessionStorage['google_oauth_state']`                                                      |
| `useGoogleCallbackFlow` | 缺 `code` 或 `state`、或與 `sessionStorage` 的 `state` 不一致 → 顯示錯誤，清掉 storage，2 秒後回 `/login`         |
| `useGoogleCallbackFlow` | `route.query` 值可能是陣列，只接受單一字串，其餘視為缺少參數                                                      |
| `useGoogleCallbackFlow` | 後端失敗 → 「Google 登入失敗，請重新嘗試」，2 秒後回 `/login`；元件卸載時清掉 `setTimeout`                        |

## 6. 登入頁的過期提示

`request.ts` 在強制登出時導向 `/login?expired=1`。`useLoginFlow` 掛載時若 `route.query.expired === '1'` 顯示 warning「登入已過期，請重新登入」，並 `router.replace` 清掉 query。

## 觀察

- `useAsyncGuard`（`guard.run`／`guard.alive`）貫穿登入、驗證、Google callback：元件在非同步期間卸載時，不再導頁或更新狀態（登入流程的 M-02 註解：避免使用者已離開登入頁後被強制導回）。
- `redirectAfterAuthLogin` 直接 `import router from '@/router'`，不用 `useRouter()`，因為在 `await` 之後呼叫 `useRouter()` 會失效（函式註解）。
- `useAuth` 內部呼叫 `usePushNotifications()`，所以 `auth` 依賴 `notification`（第 3 層依賴表中的 `auth → notification`）。

## 待確認

- `LoginView.vue`、`RegisterView.vue`、`CompleteRegistrationView.vue`、`GoogleCallbackView.vue`、`TurnstileField` 元件的畫面細節未讀；`TurnstileField` 如何重置 widget 只依 `turnstileFieldRef.value?.reset()` 推斷。
- `auth` store 的 `mergeSessionUser` 呼叫端未搜尋。
- `userDetailSession`（`refreshTokenIfSessionDriftedOnUserDetail`）在 session 與伺服器角色／模組不一致時的換證行為屬 `user` feature，見 [user 功能流程](./user.md) §2。
- 後端各錯誤碼（例如帳號停用、Turnstile 失敗）的前端文案由 `handleError` 與後端 `message` 決定，沒有逐一列出。
