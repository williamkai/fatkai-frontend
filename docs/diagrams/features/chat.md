# chat 功能流程

來源檔案：

- `src/features/chat/routes.ts`
- `src/features/chat/api/index.ts`
- `src/features/chat/constants/index.ts`
- `src/features/chat/composables/useChatRoom.ts`（開頭註解、`fetch*`、`handleRealtimeMessage`、`connect`、`disconnect`、`startConnecting`、`sendMessage`、各動作函式、權限判斷）
- `src/features/chat/composables/useChatRoomList.ts`
- `src/features/chat/composables/pendingRoomPassword.ts`
- `src/features/chat/types/index.ts`（僅 `ChatEventType`、`ChatEvent`）
- `src/features/chat/views/ChatRoomListView.vue`、`ChatRoomView.vue`（僅 router、密碼對話框相關行）
- `src/core/utils/url.ts`

## 概觀

聊天室：REST 管理房間、成員、歷史訊息；WebSocket 收發即時訊息與事件。
路由：`/chat`（列表）、`/chat/:roomId`（房間），在 MainLayout 下，只要求登入（`requiresAuth`），沒有 `requiredModule`；建立聊天室需 `CHAT` 模組（`README.md`），該檢查不在路由 meta。
WebSocket：`/v1/chat/rooms/{roomId}/ws[?password=…]`，經 `buildWebSocketUrl` 把 `http(s)` 換成 `ws(s)`。
事件型別（`ChatEventType`）：`joined`、`message_created`、`message_updated`、`message_deleted`、`member_list_changed`、`online_count_changed`、`error`。
連線狀態（`ChatConnectionState`）：`idle`、`connecting`、`open`、`closed`、`password_required`、`banned`。

## 1. 列表與進房

```mermaid
sequenceDiagram
    participant L as ChatRoomListView
    participant PW as pendingRoomPassword（記憶體）
    participant R as Router
    participant V as ChatRoomView
    participant C as useChatRoom
    participant BE as 後端

    L->>L: 點房間卡片
    alt 公開房間
        L->>R: push ChatRoomDetail
    else 私人房間
        L->>L: 彈出密碼對話框
        L->>PW: setPendingRoomPassword(roomId, password)
        L->>R: push ChatRoomDetail
    end
    R->>V: 進入 /chat/:roomId
    V->>C: onMounted → startConnecting(consumePendingRoomPassword(roomId))
    Note over PW,C: 讀一次就清空；直接輸入網址進房讀不到<br/>就走密碼輸入流程
    C->>BE: GET /v1/chat/rooms/:id（房間詳情，免密碼）
    alt is_banned
        C-->>V: connectionState = banned
    else 非公開且沒有密碼
        C-->>V: connectionState = password_required（彈出密碼對話框）
    else 可連線
        C->>C: connect(password)
    end
```

- 密碼只暫存在模組層級變數（不是 `ref`、不進 store、不放網址），避免被畫面重新渲染保留；詳情頁讀一次後立刻清空。
- `startConnecting` 用 `startConnectingGuard` 擋掉過期呼叫，只在最新一次且仍掛載時才往下連。

## 2. 進房後的資料載入順序

**必須等到 `joined` 事件才能打歷史訊息與成員清單**，不能靠 WebSocket 的 `onopen`。

```mermaid
sequenceDiagram
    participant C as useChatRoom
    participant WS as 後端 WebSocket
    participant API as REST

    C->>WS: new WebSocket(…/ws?password=…)
    WS-->>C: onopen（accept() 後立刻觸發）
    Note over C,WS: 此時後端的 authorize_and_join()<br/>（含第一次加入的 member INSERT + commit）<br/>還在 accept() 之後非同步執行，<br/>成員資格不保證已存在
    WS-->>C: joined 事件（commit 之後才送）
    C->>C: fetchInitialRoomData（只執行一次）
    C->>API: GET /rooms/:id/messages（最新一批）
    C->>API: GET /rooms/:id/members（第 1 頁）
    API-->>C: 歷史訊息、成員清單
    C->>C: 歷史與即時訊息以 id 去重合併後排序
```

- 若在 `joined` 之前就打這兩支 API，會收到 `AUTH_ACCESS_DENIED`（您尚未加入此聊天室），第一次進房時最明顯（`useChatRoom.ts` 開頭註解）。
- 歷史訊息請求等待期間，WebSocket 持續收到的新訊息不能被整批覆寫蓋掉，所以用 `id` 去重合併（程式碼註解引用 M-05）。
- 設定暱稱成功後會再呼叫一次 `fetchInitialRoomData()` 當保底；它有 `hasFetchedInitialRoomData` 旗標，不會重複載入。

## 3. 即時事件處理

```mermaid
flowchart TB
    raw["收到 WebSocket 訊框"] --> parse{"JSON.parse 成功？"}
    parse -- 否 --> warn["console.warn，忽略"]
    parse -- 是 --> ev{"event"}
    ev -- joined --> j["fetchInitialRoomData"]
    ev -- message_created --> mc["upsertMessage：id 已存在則忽略，<br/>否則 push 並 newMessageTick++"]
    ev -- message_updated --> mu["取代已載入範圍內的同 id 訊息"]
    ev -- message_deleted --> md["改寫該訊息的 content／is_deleted／updated_at"]
    ev -- member_list_changed --> ml["fetchMembers（重抓到目前已展開頁數）"]
    ev -- online_count_changed --> oc["更新 room.online_count／online_user_ids"]
    ev -- message_ack --> ack["settlePendingSend：這次送出已寫入，丟棄暫存內容"]
    ev -- error --> er["ElMessage.warning，不中斷連線；帶 client_id 則還原那次送出的內容"]
```

- 編輯、刪除訊息與踢人、解封都走 **REST**，成功後**不手動改本機狀態**，而是等後端經 WebSocket 廣播回來（自己的操作也會收到），統一由上面的 handler 套用，避免與 WS 版本打架。
- 發送訊息走 WebSocket，帶隨機 `client_id`：`socket.send(JSON.stringify({ content, client_id }))`；`sendMessage` 回傳 `false`（`connectionState` 不是 `open`，提示「尚未連線，無法送出訊息」，或 `socket.send` 丟出例外）時輸入框不清空。
- 送出確認（S36）：送出後把內容暫存在 `pendingSends`（key＝`client_id`）。收到 `message_ack` 才算成功並丟棄暫存；收到帶同一 `client_id` 的 `error`（發言太快、尚未設定暱稱等）、等待超過 `CHAT_SEND_ACK_TIMEOUT_MS`（10 秒）或連線中斷時，呼叫 `onFailed(content)`，房間頁據此呼叫 `ChatMessageInput.restore()` 把內容放回輸入框（使用者已在打新內容時接在前面，不覆蓋）。離開頁面（`disconnect`）只清計時器，不還原。
- 編輯訊息：`ChatMessageItem` 的 `submitUpdate` 回傳 `Promise<boolean>`，成功才關閉編輯框，失敗（例如超過可編輯時限）保留編輯內容。
- 訊息編輯按鈕只在「自己的訊息、未刪除、建立後 60 分鐘內」顯示（`CHAT_MESSAGE_EDIT_WINDOW_MINUTES`），僅為提前隱藏，實際仍以後端為準。刪除則自己的訊息或房主／admin 可刪（不限時間）。

## 4. 連線狀態與關閉處理

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> connecting: connect()
    connecting --> open: onopen
    connecting --> password_required: close 4002，或 1008（連線中）
    connecting --> closed: close 4003（密碼錯誤次數過多）
    connecting --> banned: close 4001
    open --> banned: close 4001
    open --> closed: close 1008／1013／1001／1000／其他
    password_required --> connecting: 使用者送出密碼
    closed --> [*]
    banned --> [*]
```

| close code                              | 結果與提示                                                                                                                       |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 4001 `CHAT_WS_CLOSE_BANNED`             | `banned`，「您已被移出此聊天室」                                                                                                 |
| 4002 `CHAT_WS_CLOSE_PASSWORD_INCORRECT` | `password_required`，「密碼錯誤」（對話框再次打開）                                                                              |
| 4003 `CHAT_WS_CLOSE_PASSWORD_LOCKED`    | `closed`，「密碼錯誤次數過多，請 15 分鐘後再試」（不再彈出密碼對話框，避免邀請注定被拒絕的嘗試）                                 |
| 1008                                    | 連線中：`password_required`；已連線：`closed`，並呼叫 `probeSession()` 打一次需登入的 API，讓攔截器在 token 已被撤銷時導回登入頁 |
| 1013                                    | `closed`，「連線人數已滿或操作過於頻繁，請稍後再試」                                                                             |
| 1001                                    | `closed`，「此聊天室已被房主刪除」                                                                                               |
| 1000 或其他                             | `closed`；非 1000 且非連線中時提示「已離開聊天室」                                                                               |

- 元件卸載時 `disconnect()` 先清掉 `onclose`、`onmessage`，再 `close(1000)`；帶 1000 是因為不帶代碼時瀏覽器會收到 1005，會被 `onclose` 當成非正常關閉。
- 密碼放在 WS URL 的 query string（瀏覽器原生 `WebSocket` 不能帶自訂 header）。程式碼註解標明這是已知風險並刻意接受，後端以 nginx `no_query` log format 緩解 origin access log，瀏覽器歷史與中介層紀錄尚未處理。
- 前端沒有自動重連：`closed` 之後要使用者重新進房。

## 5. 房主與成員動作

| 動作             | API                                             | 回饋                                               |
| ---------------- | ----------------------------------------------- | -------------------------------------------------- |
| 建立房間         | `POST /v1/chat/rooms`                           | 成功後重新 `fetchData` 列表                        |
| 修改房間設定     | `PATCH /v1/chat/rooms/:id`                      | 成功後本機更新 `room.name`                         |
| 刪除房間（房主） | `DELETE /v1/chat/rooms/:id`                     | `confirmAndDelete`；導回列表由 `ChatRoomView` 負責 |
| 設定自己的暱稱   | `PATCH /v1/chat/rooms/:id/me`                   | 404 → `isRoomMissing`，view 導回列表               |
| 踢人             | `DELETE /v1/chat/rooms/:id/members/:userId`     | 等 `member_list_changed` 廣播                      |
| 解除封鎖         | `POST /v1/chat/rooms/:id/members/:userId/unban` | 等 `member_list_changed` 廣播                      |
| 編輯訊息         | `PATCH /v1/chat/rooms/:id/messages/:messageId`  | 等 `message_updated` 廣播                          |
| 刪除訊息         | `DELETE /v1/chat/rooms/:id/messages/:messageId` | 等 `message_deleted` 廣播                          |

## 觀察

- 設定暱稱需要人工互動，`setDisplayName` 的註解說明它一定晚於 `joined` 抵達，因此保底的 `fetchInitialRoomData()` 正常情況下是 no-op。
- 聊天推播（Web Push）與房間 WebSocket 是兩條獨立管道；離開房間後的通知靠 `notification` feature（見[該文件](./notification.md)的訂閱流程，若已完成）與 `public/push-sw.js`。
- `constants/index.ts` 的欄位長度與 close code 都標註「對齊後端 `app/features/chat/constants.py`」，後端改值時前端要手動同步。

## 待確認

- `ChatRoomView.vue` 只用 grep 看了密碼對話框與 `startConnecting` 相關行，其餘畫面行為（捲動到底、成員面板開關）未讀。
- `probeSession()` 的實作未讀，圖中描述依註解「打一次需登入的 API」。
- 後端 WebSocket 的閒置重驗、連線人數上限與頻率限制邏輯見後端 `features/chat.md`，前端只看得到 1008／1013 結果。
