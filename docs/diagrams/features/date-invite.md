# date-invite 功能流程

來源檔案：

- `src/features/date-invite/routes.ts`
- `src/features/date-invite/api/index.ts`
- `src/features/date-invite/constants.ts`
- `src/features/date-invite/composables/useDateInviteEditor.ts`
- `src/features/date-invite/composables/useDateInviteDetail.ts`（函式清單與 grep）
- `src/features/date-invite/composables/useDateInviteGuestView.ts`
- `src/features/date-invite/utils/guestToken.ts`、`guestRules.ts`、`cuteStyleExtra.ts`（開頭）
- `src/features/date-invite/views/DateInviteGuestView.vue`（grep：token 與 cute 流程）
- `src/router/navigationGuard.ts`
- `README.md`

## 概觀

約會邀請任務：主辦人（登入使用者）建立邀請、挑候選地點與可赴約時間、加入受邀者並取得專屬連結；**受邀者免登入**，靠連結中的 token 回覆。需要 `DATE_INVITE` 模組。
路由：

| 路徑                   | name              | 存取                                                                         |
| ---------------------- | ----------------- | ---------------------------------------------------------------------------- |
| `/date-invites`        | `DateInviteHome`  | `requiresAuth` + `DATE_INVITE`（MainLayout；頁籤：邀請列表、地點庫）         |
| `/date-invites/create` | –                 | 同上                                                                         |
| `/date-invites/:id`    | –                 | 同上                                                                         |
| `/date-invites/guest`  | `DateInviteGuest` | **不掛 MainLayout、不要求登入**；`skipGenderGate` + `skipSyncPreferenceGate` |

訪客頁的兩個 skip 旗標是為了「受邀者剛好也是本站使用者、但還沒填性別／同步偏好」時，不被導去新手精靈而擋掉這個公開頁面（`routes.ts` 註解；守衛規則見[第 2 層](../02-routes-and-guards.md)）。訪客路由匯出自 `dateInviteGuestRoutes`，在 `router/index.ts` 與其他頂層路由並列。

API（`/v1/date-invites/…`）：

- 地點庫：`locations/` 的 `GET`、`POST`、`PATCH /:id`、`DELETE /:id`
- 邀請：`GET`、`POST`、`GET /:id`、`PATCH /:id`、`DELETE /:id`、`POST /:id/guests`、`DELETE /:id/guests/:guestId`、`POST /:id/finalize`
- 候選地點：`PATCH /:id/locations`、`POST /:id/locations`、`DELETE /:id/locations/:inviteLocationId`
- 訪客：`GET guest/view`、`POST guest/response`、`POST guest/rsvp`

## 1. 狀態

| 邀請狀態    | 文案       | 受邀者狀態  | 文案     |
| ----------- | ---------- | ----------- | -------- |
| `open`      | 收集回覆中 | `pending`   | 尚未填寫 |
| `finalized` | 已定案     | `responded` | 已填寫   |
|             |            | `confirmed` | 確認出席 |
|             |            | `withdrawn` | 不參加   |

```mermaid
stateDiagram-v2
    state "邀請" as inv {
        [*] --> open: 建立
        open --> finalized: 主辦人定案（選地點、日期、時段）
    }
    state "受邀者" as gst {
        [*] --> pending: 主辦人新增受邀者
        pending --> responded: 填寫回覆（出席：地點＋時段＋留言；或不出席）
        responded --> confirmed: 定案後 RSVP 確認出席
        responded --> withdrawn: RSVP 取消出席
        confirmed --> withdrawn: RSVP 取消出席
    }
```

> 受邀者狀態的轉換是依文案、`submitResponse`／`submitRsvp` 的呼叫與 `data.attending` 的提示推得，狀態機本身在後端；前端沒有直接宣告轉換規則。

後端規則 `canRemoveGuest`：邀請**定案後**，已回覆（`responded`）或已確認（`confirmed`）的受邀者不可移除（後端回 400），前端先在 `guestRules.ts` 判斷以隱藏／停用按鈕。

## 2. 主辦人：建立邀請

```mermaid
flowchart TB
    c["createInvite(data, { isCuteStepsValid })"] --> b{"防止重複送出：isSaving？"}
    b -- 是 --> x["忽略"]
    b -- 否 --> l{"至少勾選一個候選地點？"}
    l -- 否 --> e1["error「請至少勾選一個候選地點」"]
    l -- 是 --> cs{"style = cute 且對話步驟無效？"}
    cs -- 是 --> e2["error「請完成可愛風格的對話步驟設定」"]
    cs -- 否 --> tz{"可赴約起訖、連結期限都含時區？<br/>isAwareIsoDateTime"}
    tz -- 否 --> e3["error「…必須包含時區」"]
    tz -- 是 --> rg{"結束時間晚於開始時間？"}
    rg -- 否 --> e4["error「可赴約結束時間必須晚於開始時間」"]
    rg -- 是 --> dd["同地點去重（保留第一筆）"]
    dd --> api["POST /v1/date-invites/"]
```

- 候選地點來自「地點庫」（`GET locations/`，一次取 100 筆）。
- **時間必須帶時區**：`isAwareIsoDateTime` 檢查可赴約起訖與連結期限，避免後端把無時區字串當成別的時區；與全站日期規範（UTC 儲存、台北曆日顯示）一致。
- 同一地點重複會被後端以 422 拒絕；UI 勾選本來不會重複，這裡的去重只是防禦。
- 兩種邀請風格：`normal`（直接選擇送出）、`cute`（對話式分步詢問，粉色可愛系外觀 `CUTE_CARD_CLASS`）。

## 3. 主辦人：邀請詳情

`useDateInviteDetail` 以單一邀請 id 為中心，所有寫入成功後都重抓邀請：

| 動作                     | API                                    | 前置檢查                                                                 |
| ------------------------ | -------------------------------------- | ------------------------------------------------------------------------ |
| 新增受邀者               | `POST /:id/guests`                     | –                                                                        |
| 移除受邀者               | `DELETE /:id/guests/:guestId`          | `confirmAndDelete`；定案後的限制見上                                     |
| 更新邀請                 | `PATCH /:id`                           | 時間須含時區、結束晚於開始（未改的欄位用現有值比對）                     |
| 更新／新增／移除候選地點 | `PATCH`／`POST`／`DELETE …/locations…` | 移除用 `confirmAndDelete`                                                |
| 定案                     | `POST /:id/finalize`                   | `submitFinalize`：地點、日期、時段都要選，否則「請選擇地點、日期與時段」 |
| 複製訪客連結             | –                                      | `buildGuestLink(origin, token)` 寫入剪貼簿                               |

- 載入失敗用 `loadFailed` 旗標，與一般錯誤分開，頁面顯示重試入口。

## 4. 受邀者：token 與連結

**token 不進 URL path、不進 query、不進伺服器日誌**：

```mermaid
sequenceDiagram
    participant H as 主辦人
    participant G as 受邀者瀏覽器
    participant V as DateInviteGuestView
    participant API as 後端

    H->>G: 分享連結 /date-invites/guest#tk=<token>
    Note over G: fragment（#）不會送到伺服器，也不進 access log
    G->>V: 開啟頁面
    V->>V: consumeGuestToken()：讀 #tk= → 存 sessionStorage → history.replaceState 清掉網址列
    Note over V: 清掉後同分頁重新整理仍需 token，<br/>所以暫存 sessionStorage（僅限該分頁）
    V->>API: GET /v1/date-invites/guest/view<br/>header: X-Guest-Token
    alt 成功
        API-->>V: GuestViewData
    else RES_NOT_FOUND
        V->>V: notFound（連結無效）
    else 其他錯誤
        V->>V: loadFailed（連結有效但暫時性失敗）→ 重試入口 + toast
    end
```

- API 層的 token 放在 **`X-Guest-Token` header**（`guestHeaders`），與 JWT 完全分開；`request.ts` 仍會帶 Cookie（`withCredentials`），所以本站使用者以訪客身分開連結時兩種身分並存，後端以哪個為準不在前端判斷。
- `sessionStorage` 不可用（例如私密模式）時，`storeToken`／`readStoredToken` 靜默失敗，只代表重新整理後需重開連結。
- 沒有 token（`null`）→ 直接 `notFound`。

## 5. 受邀者：回覆流程

```mermaid
flowchart TB
    v["viewData"] --> mode{"邀請風格"}
    mode -- normal --> n["一般表單：選地點、時段、留言 → 送出"]
    mode -- cute --> p["parseCuteStyleExtra(style_extra)"]
    p -- 解析失敗 --> n
    p -- 成功 --> w["對話式分步（step 0…；可有 -1 的前置步驟）<br/>動作：message／select_location／select_time／end"]
    w --> s["summary（已選地點）／wizard／quick_edit"]
    n --> a{"出席？"}
    s --> a
    a -- 是 --> sa["submitAttend：必須有地點與至少一個時段<br/>否則 error「請選擇地點與至少一個時段」"]
    a -- 否 --> sr["submitResponse({ attending: false })"]
    sa --> post["POST guest/response"]
    sr --> post
    post --> upd["以回應覆寫 viewData；success「已送出」"]
    fin["邀請已定案後"] --> rsvp["POST guest/rsvp：確認出席 / 取消出席"]
```

- **`style_extra` 後端不驗證內容**：主辦人手動編輯或日後換編輯器都可能打錯，所以前端 `parseCuteStyleExtra` 逐步驗證（動作須在白名單、`step` 不可重複、必須有 step 0），壞掉就整包當 `null`，**退回一般表單**，受邀者仍能回覆。
- 訪客頁的初始 cute 模式：已選過地點 → `summary`，否則 `wizard`。
- 回覆與 RSVP 的回應都是完整 `GuestViewData`，直接覆寫畫面狀態，不再另外重抓。

## 觀察

- date-invite 是唯一**在登入 App 內產生、卻給未登入者使用的公開頁面**，所以它的守衛 meta、token 傳遞方式、XSS 面（`style_extra` 文字由主辦人輸入、受邀者端渲染）比一般頁面特殊；`style_extra` 的文字最終怎麼渲染（是否 `v-html`）未讀。
- 前端的所有「先檢查」（時區、起訖、地點數量、受邀者移除限制）都只是提早提示，後端同樣會擋。
- 約會邀請的資料量小、不接離線同步，也不像聊天室有即時推播；主辦人要重新整理才會看到受邀者的回覆（程式碼中沒看到輪詢或 WebSocket）。

## 待確認

- `DateInviteHomeView`、`DateInviteListView`、`DateLocationListView`、`DateInviteDetailView` 與各元件（`TimeSlotPicker`、`CuteStepsEditor` 等）的畫面行為未讀。
- `types/index.ts` 的 `Invite`、`GuestViewData`、`DateInviteCuteStyleExtra` 完整欄位未讀；`finalized_period` 與 `TimeSlot` 的關係只依常數推斷。
- `useDateInviteList.ts`、`useDateLocationList.ts` 只讀了行數，列表篩選與地點庫 CRUD 流程未畫圖。
- 主辦人是否能重新開啟已定案的邀請、受邀者連結期限（`expires_at`）過期後的畫面，前端沒有看到相關流程。
