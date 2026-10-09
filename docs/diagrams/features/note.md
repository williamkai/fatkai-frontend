# note 功能流程

來源檔案：

- `src/features/note/routes.ts`
- `src/features/note/api/index.ts`
- `src/features/note/composables/useNoteEditFlow.ts`
- `src/features/note/composables/useNoteDetailPageFlow.ts`（開頭）
- `src/features/note/composables/useNoteComments.ts`
- `src/features/note/composables/useNoteUpload.ts`
- `src/features/note/composables/usePublicGuideNotes.ts`
- `src/features/note/constants/noteVisibility.ts`、`vditorAssets.ts`（grep）
- `src/features/note/stores/noteReader.ts`
- `src/features/note/types/index.ts`（grep：可見性與導覽型別）
- `src/features/home/routes.ts`（公開文章路由）
- `src/core/utils/url.ts`（`buildWebSocketUrl`）
- `README.md`

## 概觀

Markdown 筆記：Vditor 編輯器、標籤、私人／公開可見性，公開筆記可留言（即時更新）。
路由：

| 路徑                         | name         | 元件                                         | 說明                                                |
| ---------------------------- | ------------ | -------------------------------------------- | --------------------------------------------------- |
| `/note`                      | `NoteList`   | `NoteListView`                               | 筆記清單（`NoteLayout` 巢狀）                       |
| `/note/create`               | `NoteCreate` | `NoteEditView`                               | 新增                                                |
| `/note/:id`                  | `NoteDetail` | `NoteDetailView`                             | 查看                                                |
| `/note/:id/edit`             | `NoteEdit`   | `NoteEditView`                               | 編輯                                                |
| `/articles`、`/articles/:id` | –            | `PublicNoteListView`／`PublicNoteDetailView` | **公開文章，路由定義在 `home/routes.ts`**，不需登入 |

`/note*` 父層：`requiresAuth` + `requiredModule: NOTE`。**筆記模組沒有離線功能**（`README.md`）。
API（`/v1/notes/`）：`POST`、`GET`、`GET /:id`、`PATCH /:id`、`DELETE /:id`；公開：`GET /public/`、`GET /public/:id`、`GET /public/guides?type=`；留言：`GET|POST /:noteId/comments`、`GET /:noteId/comments/mine`、`PATCH|DELETE /:noteId/comments/:commentId`；WebSocket：`/v1/notes/:noteId/ws`。
`note` 與 `home` 互相有 import（`home → note` 4 條），因為首頁的公開文章與導覽卡片用 note 的公開 API 與元件。

## 1. 可見性狀態

```mermaid
stateDiagram-v2
    [*] --> private: 新增（預設）
    [*] --> pending: 新增並選「公開」
    private --> pending: 編輯選「公開」
    pending --> public: 管理員核准
    pending --> rejected: 管理員駁回
    rejected --> pending: 使用者再次送出（維持公開）
    public --> private: 編輯選「私人」
    pending --> private: 編輯選「私人」
```

> 上圖是依狀態名稱、表單註解與後台路由推得的轉換，實際規則由後端決定；前端只確定「`rejected`／`pending` 再送出公開 → 後端轉回 `pending`」（`toEditableVisibility` 註解）。

- 使用者只能在 `private`／`public` 之間選；`pending`／`rejected` 由伺服器決定（`NoteVisibilityState = NoteVisibility | 'pending' | 'rejected'`）。
- 編輯表單把 `pending`／`rejected` **映射成「公開」**顯示（`toEditableVisibility`）：維持原狀態送出即等同重新申請，後端會轉回 `pending`。
- 狀態的文字與顏色集中在 `NOTE_VISIBILITY_STATE_META`（私人／公開／審核中／已駁回），卡片、詳情頁、列表篩選、後台審核頁共用，避免各元件各自判斷（例如過去 `pending` 沒有對應選項時被誤標成「私人」）。
- 審核入口在後台 `/admin/notes/pending`，見 [admin 功能流程](./admin.md) §3：後台提供 `approve`、`reject`、`takedown` 三支 API；前端 `note` 本身不含審核動作。

## 2. 新增與編輯

```mermaid
sequenceDiagram
    participant V as NoteEditView
    participant F as useNoteEditFlow
    participant N as useNote
    participant U as useNoteUpload
    participant E as VditorEditor

    V->>F: 掛載
    alt 編輯模式（有 :id）
        F->>F: parseNoteRouteId；無效 → router.back()
        F->>N: getNote(id)
        N-->>F: 資料 → 寫入 form；isReady = true
        Note over F,E: 編輯模式要等資料載入完才顯示編輯器<br/>避免 Vditor 先用空字串掛載、再被拆掉重掛<br/>（非同步初始化中途 destroy 可能讓內容寫不進去）
    else 新增模式
        F->>F: 一開始就 isReady
    end
    E->>U: 貼圖／上傳圖片
    U->>U: 需 FILES 模組、validateImageUpload
    U->>U: fileAPI.upload → resolveSafeImageUrl（僅 http／https）
    U-->>E: Markdown `![安全替代文字](URL)`
    Note over E: 上傳中 setUploadPending(true)
    V->>F: handleSave
    F->>F: 上傳中 → warning「圖片上傳中，完成後才能儲存筆記」
    F->>F: 標題與內容必填；標籤以逗號（半形或全形）切開、去空白
    F->>N: updateNote／createNote
    N-->>F: 成功
    F->>V: router.push NoteDetail
```

圖片上傳的安全處理：

| 風險                                                  | 處理                                                                                                                                                   |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 檔名是不可信任輸入                                    | `sanitizeMarkdownImageAltText`：移除副檔名、控制字元、HTML 與 Markdown 結構字元（`\ [ ] ( ) < > " ' \` &`），合併空白，限制 120 字，空則用「上傳圖片」 |
| 後端回傳的 URL 可能是 `javascript:`、`data:`、`blob:` | `resolveSafeImageUrl`：只接受 `http:`／`https:`，並把括號編碼成 `%28`／`%29`，避免破壞 Markdown destination                                            |
| 錯誤顯示                                              | 由 Vditor handler 回傳並顯示 inline tip；此處**不再 `ElMessage` 錯誤**，避免一次操作兩份回饋（成功仍有 `ElMessage.success`）                           |
| 沒有 FILES 模組                                       | 「貼圖／上傳圖片需先開通檔案模組（FILES）」                                                                                                            |

- Vditor 執行期資源由本專案 `public/vditor` 發布，不依賴第三方 CDN（`vditorAssets.ts` 註解）；`npm run dev`／`build` 前由 `sync:vditor-assets` 從 `node_modules` 複製，且因約 23 MB 被排除在 Service Worker 預快取外（見[第 0 層](../00-system-context.md)）。

## 3. 詳情頁

- `useNoteDetailPageFlow`：用 `useAsyncGuard` 包住整段（含「id 無效」的同步分支）以推進 generation，讓正在進行的舊請求變過期。
- 三種結果：id 無效（「筆記網址無效，請返回筆記列表重新選擇。」）、載入失敗（「無法載入這則筆記；筆記可能不存在、你沒有查看權限，或目前連線異常。」）、成功（同時從 Markdown 抽出目錄 `toc`）。
- 可見性徽章與補充說明（`pending`／`rejected` 時）來自 `NOTE_VISIBILITY_STATE_META`。
- 閱讀字級由 `useNoteReaderStore`（`noteReader`，只在 note 內使用的 Pinia store）持久化 `fontSizeRem`，載入時 `resolveNoteFontSizeRem` 驗證並夾到範圍內。

## 4. 公開導覽文章

`usePublicGuideNotes.loadGuideNotes(type)`：依 `SystemModuleCode | NoteGuideTopic` 取導覽文章，供首頁導覽卡片使用。

```mermaid
flowchart TB
    l["loadGuideNotes(type)"] --> id["latestRequestId + 1"]
    id --> c{"cache 有該 type？"}
    c -- 是 --> hit["直接套用，isLoading = false"]
    c -- 否 --> api["GET /v1/notes/public/guides?type="]
    api -- 成功 --> store["寫入 cache（只快取成功結果）<br/>是最新請求才更新 guideNotes"]
    api -- 失敗 --> fail["是最新請求才清空；warning（可用 errorMessage 覆蓋或設 null 靜音）；回傳 null"]
```

- 回傳 `null` 代表讀取失敗，與「沒有文章」的空陣列區分，呼叫端可據此顯示備援內容。
- 快取只存在記憶體（同一次進站內重複開同一張卡片不再重打）。

## 5. 留言與即時更新

**寫入永遠走 REST；WebSocket 只負責通知「別人寫入後，畫面要更新」**，且前端連線後從不 `send`。

```mermaid
sequenceDiagram
    participant C as useNoteComments
    participant API as REST
    participant WS as WebSocket /v1/notes/:id/ws

    C->>API: onMounted → GET comments（分頁）＋ GET comments/mine
    C->>WS: connectRealtime（同時進行，互不依賴）
    WS-->>C: comment_created（完整 CommentRead）
    WS-->>C: comment_updated／comment_deleted（局部 CommentPatch）
    C->>C: realtimeEventCount + 1，並直接改 threads
    WS--xC: close 1008
    C->>C: 清掉 onmessage、info「此筆記已不再公開」
    Note over C,WS: 其他關閉碼（含 1013 rate limit）一律安靜降級<br/>即時更新是錦上添花，不影響 REST 流程
```

即時事件處理：

| 事件                                 | 行為                                                                                      |
| ------------------------------------ | ----------------------------------------------------------------------------------------- |
| `comment_created` 頂層留言           | `id` 已存在則忽略（自己剛送出的）；否則 `total + 1`，**只在目前正在最後一頁**時才插入畫面 |
| `comment_created` 回覆               | 父留言在目前頁面才掛上；不在就忽略                                                        |
| `comment_updated`／`comment_deleted` | 找得到才改 `content`、`is_deleted`、`updated_at`；不在目前頁面忽略                        |

**snapshot 與即時事件的競態**（L-090）：REST snapshot 等待期間若又收到即時事件，這份 snapshot 可能早於事件、套用會把事件造成的變更蓋回舊狀態。做法：

```mermaid
flowchart TB
    s["fetchComments（attempt 0..3）"] --> e0["記下 eventsAtStart = realtimeEventCount"]
    e0 --> req["REST 取列表＋mine"]
    req --> chk{"期間 realtimeEventCount 有增加<br/>且 attempt < 3？"}
    chk -- 是 --> retry["丟棄這份 snapshot，重抓"]
    retry --> e0
    chk -- 否 --> ap["套用（連續被打斷超過上限也接受，避免忙碌時永遠載不出來）"]
```

- 建立頂層留言後，頁碼跳到 `ceil((total + 1) / 每頁筆數)`（新留言依建立時間由舊到新，落在最後一頁）；回覆不跳頁。
- `isMine(commentId)` 來自 `GET comments/mine` 的 id 清單；未登入時清空，取得失敗則安靜降級為「暫時看不到自己的編輯／刪除按鈕」。
- 元件卸載時 `disconnectRealtime`：先清 `onclose`（主動關閉不需提示）再 `close()`，避免後端 hub 連線清單卡著。

## 觀察

- 筆記留言的 WebSocket 與聊天室 WebSocket 設計**刻意不同**：聊天室 `send` 訊息、有 `joined` 事件、有多種自訂 close code 與重新驗證；留言 WS 單向通知、無密碼、close code 只認 1008。兩者共用 `buildWebSocketUrl` 與 `handled` 式的「次要功能安靜降級」原則。
- `useNoteComments` 是 `AGENTS.md`「Complex non-list logic：自訂 composable」規則的實例（註解明講「非標準 `useBaseList` 列表」）。
- 圖片上傳的 Markdown 組裝在前端完成，並以檔名清理與 URL scheme 白名單防範 XSS／Markdown 注入，是 note 最重要的安全邊界；上傳 API 本身屬 `file` feature（見 [file 功能流程](./file.md)）。

## 待確認

- `NoteListView`、`NoteDetailView`、`NoteEditView`、`NoteLayout`、`VditorEditor`、`VditorPreview`、`CommentSection` 等的畫面行為未讀；留言是否要求登入／是否有 `NOTE` 模組才可留言未確認。
- `useNote.ts`、`useNoteList.ts`、`usePublicNoteList.ts`、`usePublicNote.ts` 只讀了檔名與行數；列表搜尋、標籤篩選與分頁參數未畫圖。
- `NoteGuideTopic` 與 `NoteGuideType` 的完整值，以及首頁如何使用導覽文章，屬 `home`。
- 狀態圖中的轉換依狀態名稱、表單註解與 admin API（`approve`／`reject`／`takedown`）推得；`takedown` 後回到哪個狀態前端看不出來。
- 筆記標籤的處理（`noteTags.ts`）、`publicArticleTags.ts` 的內容未讀。
