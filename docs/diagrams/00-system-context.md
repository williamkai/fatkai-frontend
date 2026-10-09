# 第 0 層：系統全貌

來源檔案：`README.md`、`package.json`、`vite.config.ts`、`public/_redirects`、`public/push-sw.js`、`src/main.ts`、`src/App.vue`、`src/core/utils/url.ts`、`src/core/http/request.ts`、`src/stores/auth.ts`、`src/stores/serverAvailability.ts`、`src/offline/storage/db.ts`、`src/offline/sync/useAppBootstrapSync.ts`、`src/features/chat/composables/useChatRoom.ts`、`src/features/notification/composables/usePushNotifications.ts`、`src/features/notification/api/index.ts`、`src/features/auth/api/index.ts`。

## 1. 系統脈絡圖（C4 Level 1）

誰會用前端、前端依賴哪些外部服務。後端細節見後端 repo 的 `docs/diagrams/00-system-context.md`。

```mermaid
flowchart LR
    user["使用者<br/>（瀏覽器分頁／已安裝 PWA）"]
    admin["管理員"]

    subgraph sys["Kai Studio 前端（Vue 3 SPA）"]
        spa["williamkai-vue-frontend<br/>靜態檔 + Service Worker"]
    end

    api["Fatkai API<br/>（後端 REST + WebSocket）"]
    turnstile["Cloudflare Turnstile<br/>登入頁人機驗證 widget"]
    google["Google OAuth<br/>授權頁面"]
    push["瀏覽器推播服務<br/>（Web Push）"]

    user --> spa
    admin --> spa
    spa -->|"REST（Cookie 驗證）"| api
    spa -->|"WebSocket<br/>聊天室、筆記留言"| api
    spa -->|載入 script、取得 token| turnstile
    spa -->|導向授權、帶 code 回 callback| google
    push -->|"push 事件<br/>public/push-sw.js"| spa
    api -.->|傳送推播| push
```

- 前端自己不處理密碼雜湊、JWT 簽發、權限判定，這些都在後端。前端只依後端回傳的 `UserInfo`（角色、`active_modules`）做路由與選單的**顯示層**判斷，真正的授權仍由後端每支 API 把關。
- 靜態檔由誰託管，repo 內沒有直接證據。`public/_redirects` 內容為 `/* /index.html 200`，是 SPA fallback 的寫法，但未確認實際平台（見文末「待確認」）。

## 2. 瀏覽器內的容器圖（C4 Level 2）

前端在使用者瀏覽器裡實際有哪些「地方」存放程式與資料。

```mermaid
flowchart TB
    subgraph browser["使用者瀏覽器"]
        subgraph page["頁面（SPA）"]
            vue["Vue 3 應用<br/>Router／Pinia／Element Plus"]
            http["core/http/request.ts<br/>Axios 單例 + 換證佇列"]
            offline["offline/ 子系統<br/>mode／storage／sync／mirror"]
        end
        sw["Service Worker<br/>Workbox generateSW<br/>+ importScripts push-sw.js"]
        cookie[("Cookie jar<br/>HttpOnly access_token／refresh_token<br/>JS 讀不到")]
        ls[("localStorage<br/>Pinia persist")]
        idb[("IndexedDB<br/>Dexie：Local Mirror")]
        cache[("Cache Storage<br/>預快取前端靜態資源")]
    end

    api["Fatkai API"]

    vue --> http
    vue --> offline
    http -->|"withCredentials"| cookie
    http -->|REST| api
    vue -->|WebSocket| api
    offline --> idb
    offline -->|"push／pull sync"| http
    vue --> ls
    sw --> cache
    sw -.->|"push／notificationclick"| vue
```

| 儲存位置                 | 內容                                                                                                                                                                                                                                                                             | 來源                                                                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Cookie（HttpOnly）       | `access_token`、`refresh_token`；前端從不讀取或儲存 JWT 字串                                                                                                                                                                                                                     | `README.md`、`request.ts`                                                                                                                  |
| localStorage             | Pinia 持久化：`auth`（只存 `user`，key 為 `william-auth-store`）、`theme`（`theme`）、`syncSettings`（`enabledModules`）、`localMirrorPreference`（`preference`、`hasCompletedSyncPreferenceOnboarding`）                                                                        | 各 store 的 `persist.pick`                                                                                                                 |
| localStorage（非 Pinia） | `william-local-mirror-owner`（上次是誰的本機資料，登出不清）、`user_preferences:{user_uuid}`（偏好設定快取，登出清）、`user_modules:{user_uuid}`（模組廣場清單快取，登出不清）、`finance_amount_hidden`（財務金額隱藏開關）、`life_calculator_granularity`（人生計算器格子粒度） | `localMirrorOwnership.ts`、`userPreferencesSession.ts`、`userModulesSession.ts`、`useFinancePrivacy.ts`、`useLifeCalculatorGranularity.ts` |
| sessionStorage           | `google_oauth_state`（OAuth state）、`date-invite:guest-token`（訪客 token，僅該分頁）                                                                                                                                                                                           | `useAuth.ts`、`guestToken.ts`                                                                                                              |
| IndexedDB                | Dexie 單例 `offlineDb`：各模組的 Local Mirror、`sync_meta` 游標、`profile_snapshot` 等                                                                                                                                                                                           | `offline/storage/db.ts`                                                                                                                    |
| Cache Storage            | Workbox 預快取的前端靜態資源；`vditor/**` 因約 23 MB 被排除，改為功能使用時從同源載入                                                                                                                                                                                            | `vite.config.ts`                                                                                                                           |
| 記憶體                   | `useServerAvailabilityStore`（API 連不連得上），**不持久化**，重新整理後一律先假設可連上                                                                                                                                                                                         | `serverAvailability.ts`                                                                                                                    |

## 3. 啟動順序

`main.ts` 到畫面可操作的順序。重點是 session 同步**不擋首次渲染**。

```mermaid
sequenceDiagram
    participant M as main.ts
    participant P as Pinia（含 persist）
    participant R as Router
    participant A as App.vue
    participant API as 後端 API

    M->>P: createPinia() + persistedstate 外掛
    M->>M: app.use(pinia)、app.use(head)
    M->>M: request.setAuthHandlers(<br/>onRefreshSuccess／onTokenInvalid／onAuthFail)
    M->>R: app.use(router)
    M->>A: app.mount('#app')
    Note over P,R: 路由守衛只讀 persisted 快取的<br/>isLoggedIn／hasModule 等同步值
    A->>A: useAppBootstrapSync()<br/>useRouteSeoSync()<br/>useCrossTabIdentityGuard()
    M-->>API: void syncPersistedSession()<br/>GET /v1/users/me（背景）
    API-->>M: 最新 UserInfo
    M->>P: 校正角色／模組、偏好設定
    A-->>API: checkAndSyncAllModules()<br/>（離線同步檢查，見第 5 層）
```

- `syncPersistedSession` 只在 `isLoggedIn` 時執行；失敗（暫時性連線問題）會保留快取，認證失效則由 `request.ts` 的攔截器清除 session 並導向登入。
- 若伺服器上的角色或模組跟快取不同，會在 `getMe` 回來後才更新，中間短暫窗口內的資料安全性靠每支 API 自己的驗證，不靠前端守衛。
- `App.vue` 掛三個全站 composable：離線同步（啟動、連線恢復、登入轉換時觸發）、SEO（依 `meta.title`／`description` 同步標題）、跨分頁身分防護（別的分頁換帳號時本分頁 reload）。

## 4. 建置與環境

| 項目           | 內容                                                                                                                         |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 開發伺服器     | Vite，port 3000；`VITE_API_BASE_URL` 未設時 fallback `http://localhost:8000`                                                 |
| 正式建置       | `VITE_API_BASE_URL` **必填**，同源 proxy 請明確設成空字串，否則 `vite build` 直接失敗                                        |
| WebSocket 位址 | `buildWebSocketUrl()` 把 API base 的 `http` 換成 `ws`（`https` → `wss`）                                                     |
| PWA            | `vite-plugin-pwa`，`registerType: 'autoUpdate'`，manifest 名稱 "Kai Studio"，`display: standalone`                           |
| 推播           | `push-sw.js` 以 `workbox.importScripts` 掛進 SW；dev 模式的 module SW 不支援，要測推播需 `npm run build` + `npm run preview` |
| 型別檢查       | `vue-tsc --build`，`npm run build` 會先跑                                                                                    |

## 觀察

- 前端完全不碰 JWT 字串：認證只靠 HttpOnly Cookie，與後端 ADR-0004 一致。
- 「可離線」只對已安裝 PWA（standalone）成立：一般瀏覽器分頁一律視為連線優先，不寫 Dexie（見 `useModuleSyncMode.ts` 檔頭）。
- 首次渲染不等 `getMe`，換來速度，代價是 persisted 的角色／模組可能短暫過時；這是程式碼註解中明講的取捨。

## 待確認

- 靜態檔的託管平台與 SPA fallback 設定位置（`public/_redirects` 為 Netlify／Cloudflare Pages 慣用格式，但 repo 內沒有部署設定可證實）。
- 前端與後端是否同源（`VITE_API_BASE_URL` 正式值未在 repo 內，`.env.production` 未讀）。
- `.github/` 內的 CI 流程未讀，圖中未畫。
- 筆記留言的 WebSocket 路徑只從 `core/utils/url.ts` 的註解得知 `useNoteComments.ts` 會開 WS 連線，未讀其協議。
