# notification 功能流程

來源檔案：

- `src/features/notification/api/index.ts`
- `src/features/notification/composables/usePushNotifications.ts`
- `src/features/notification/types/index.ts`
- `src/features/notification/components/NotificationSettingsForm.vue`（僅 composable 使用處）
- `src/features/user/views/UserProfileView.vue`（僅掛載 `NotificationSettingsForm` 的位置）
- `public/push-sw.js`
- `vite.config.ts`（`workbox.importScripts`）

## 概觀

Web Push 訂閱開關：向瀏覽器 `PushManager` 申請訂閱，把訂閱資訊交給後端保存，讓使用者沒開著頁面時也能收到聊天室新訊息推播。長連線由瀏覽器／作業系統的推播服務維護，前端只負責「申請」與「取消申請」，不自己開連線。
**沒有獨立路由**：元件內嵌在 `/user/profile`（`UserProfileView.vue`）。
API：`GET /v1/options/`（取 `notification.vapid_public_key`）、`POST /v1/notifications/subscriptions`、`DELETE /v1/notifications/subscriptions`（body 帶 `endpoint`）。
接收端是 `public/push-sw.js`，透過 `workbox.importScripts` 掛進 Workbox 產生的 Service Worker。

## 1. 開啟推播

```mermaid
sequenceDiagram
    participant U as 使用者
    participant F as NotificationSettingsForm
    participant P as usePushNotifications
    participant B as 瀏覽器（Notification／PushManager）
    participant API as 後端

    U->>F: 打開開關
    F->>P: enable()
    alt 瀏覽器不支援
        P-->>U: warning「此瀏覽器不支援推播通知」
    else 支援
        P->>B: Notification.requestPermission()
        alt 未 granted
            P-->>U: warning「請允許瀏覽器通知權限才能開啟推播」
        else granted
            P->>API: GET /v1/options/
            alt 沒有 vapid_public_key
                P-->>U: error「伺服器尚未啟用推播功能」
            else 有
                P->>B: pushManager.subscribe(userVisibleOnly, applicationServerKey)
                B-->>P: PushSubscription（endpoint、p256dh、auth）
                P->>API: POST /v1/notifications/subscriptions
                alt 後端沒存到
                    P->>B: subscription.unsubscribe()（撤回）
                    P-->>U: error「訂閱推播失敗」
                else 成功
                    P-->>U: success「已開啟聊天室推播通知」
                end
            end
        end
    end
```

- 後端沒存到訂閱時要**撤回瀏覽器端的訂閱**：`refreshState` 只看瀏覽器有沒有訂閱，留著會讓畫面顯示「已開啟」，但伺服器沒有這筆、永遠收不到推播（程式碼註解）。
- 傳給後端的 `user_agent` 截到 255 字元（對齊後端 `PUSH_SUBSCRIPTION_USER_AGENT_MAX_LENGTH`），超過會被 schema 驗證以 422 擋下。
- 瀏覽器回傳的訂閱缺 `endpoint`、`p256dh` 或 `auth` 時丟錯「瀏覽器回傳的訂閱資訊不完整」。

## 2. 關閉推播

```mermaid
flowchart TB
    d0["disable(showFeedback)"] --> sup{"瀏覽器支援？"}
    sup -- 否 --> s0["isSubscribed = false，回傳 true"]
    sup -- 是 --> reg{"有 Service Worker 註冊？"}
    reg -- 否 --> s1["isSubscribed = false，回傳 false<br/>（提示找不到 Service Worker）"]
    reg -- 是 --> sub{"有目前的訂閱？"}
    sub -- 否 --> s2["isSubscribed = false，回傳 true"]
    sub -- 是 --> un["先 subscription.unsubscribe()（本機）"]
    un --> flag["isSubscribed = false"]
    flag --> del["DELETE /v1/notifications/subscriptions<br/>{ endpoint }"]
    del -- 成功 --> ok["回傳 true"]
    del -- 失敗 --> warn["warning「但本機已停止接收推播」，回傳 false"]
```

- **順序是先關本機、後通知後端**：即使後端刪除失敗，本機也已停止接收；`isSubscribed` 在 API 呼叫前就設成 `false`。
- `disable({ showFeedback: false })` 由 `auth` 的 `useAuth.logout` 靜默呼叫：必須在 `authAPI.logout()` 清 Cookie **之前**取消訂閱，否則取消訂閱的 API 會變成未認證請求（見 [auth 功能流程](./auth.md)）。只清本裝置的訂閱，不影響同帳號其他裝置。

## 3. 狀態同步

```mermaid
stateDiagram-v2
    [*] --> 不支援: 缺 serviceWorker／PushManager／Notification
    [*] --> 讀取中: onMounted，isSupported = true
    讀取中 --> 已訂閱: getSubscription() 非 null
    讀取中 --> 未訂閱: getSubscription() 為 null，或讀取失敗
    未訂閱 --> 已訂閱: enable 成功
    已訂閱 --> 未訂閱: disable
```

- `refreshState` 只看**瀏覽器**有沒有訂閱，不查後端。
- 用 `stateGeneration` 做 latest-wins：初始查詢是非同步的，使用者可能在它回來前就按 enable／disable；任何直接寫入 `isSubscribed` 的操作都會讓較早啟動的查詢失效。

## 4. 收到推播（Service Worker）

```mermaid
sequenceDiagram
    participant PS as 瀏覽器推播服務
    participant SW as push-sw.js
    participant OS as 系統通知
    participant W as 瀏覽器視窗

    PS->>SW: push 事件（payload JSON：title、body、url）
    SW->>SW: 無 data 或 JSON 解析失敗 → 直接忽略
    SW->>OS: showNotification(title, { body, icon, badge, data.url })
    OS->>SW: 使用者點通知（notificationclick）
    SW->>SW: 關閉通知，取目標 url（預設 /）
    SW->>W: clients.matchAll
    alt 已有 pathname 完全相同的視窗
        SW->>W: focus()
    else
        SW->>W: openWindow(url)
    end
```

- 比對視窗用 `new URL(...).pathname` 完全相等，避免 `/chat/1` 誤判 `/chat/10` 已經開著（字串 `includes()` 的子字串問題，程式碼註解）。
- `push-sw.js` 是純 classic script（不能 import／export）；dev 模式的 module Service Worker 不支援 `importScripts`，測推播要 `npm run build` + `npm run preview`（`vite.config.ts` 註解）。

## 觀察

- 文案寫死「聊天室推播通知」；feature 名稱是 `notification`，但目前實際只服務聊天室。
- 登出時若無法確認訂閱已清除，會跳確認框「推播訂閱尚未清除」讓使用者決定要不要仍登出。
- 前端沒有「通知清單」或已讀狀態，推播的內容與觸發條件完全由後端決定。
- `GET /v1/options/` 的回應只宣告 `notification` 子集，其餘欄位（程式碼註解提到 finance）不在此 feature。

## 待確認

- `NotificationSettingsForm.vue` 只用 grep 確認它呼叫 `usePushNotifications()`，開關的畫面行為與 `permission` 為 `denied` 時的引導文案未讀。
- 推播 payload 的欄位只依 `push-sw.js` 讀取的 `title`、`body`、`url` 描述，後端實際格式未對照。
