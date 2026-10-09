# file 功能流程

來源檔案：

- `src/features/file/api/index.ts`（整個 feature 只有這個檔案，加 spec）
- `src/features/note/composables/useNoteUpload.ts`（唯一使用者）
- `src/core/utils/imageUpload.ts`
- `src/features/admin/api/file.ts`、`src/features/admin/composables/useAdminFile.ts`（對照）
- `src/features/image-transform/api/index.ts`、`food-library/api/index.ts`（上傳逾時對照）
- `AGENTS.md`、`README.md`

## 概觀

`file` 是前端目錄中最小的 feature：**只有 `api/index.ts`**，沒有路由、畫面、composable、types 資料夾。`README.md` 的 feature 表有 `file` 一列（存取權限 `FILES`、負責範圍「檔案上傳」），但實際沒有獨立頁面；檔案管理頁屬 `admin`。
後端對應的 `file` 是「可注入的 Infrastructure Feature」（後端 `AGENTS.md`）；前端的對應方式是：其他 feature 直接 `import { fileAPI } from '@/features/file/api'`。

唯一端點：`POST /v1/files/upload`（multipart，`timeout: 0`），回傳 `{ id, url, filename }`。

## 1. 誰在使用

```mermaid
flowchart LR
    note["note：useNoteUpload<br/>編輯器貼圖／上傳圖片"] -- "fileAPI.upload" --> file["file/api"]
    admin["admin：adminFileAPI<br/>素材庫上傳（另一組端點）"] -.-> adm_ep["POST /v1/admin/files/upload"]
    food["food-library／exercise-library<br/>代表圖片：PATCH /:id/image"] -.-> own["各自的端點，不經 file/api"]
    img["image-transform<br/>POST /v1/image-transforms"] -.-> own2["各自的 multipart，不經 file/api"]
```

| 使用者                             | 端點                                                        | 逾時        | 備註                                                                                     |
| ---------------------------------- | ----------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------- |
| `note`（筆記編輯器圖片）           | `POST /v1/files/upload`                                     | `0`（不限） | 需 `FILES` 模組；`validateImageUpload` 先擋                                              |
| `admin`（素材庫）                  | `POST /v1/admin/files/upload`                               | `0`（不限） | 影片可達 200 MB，註解：「必須關掉全域 timeout（見 known-design-decisions『檔案上傳』）」 |
| `food-library`／`exercise-library` | `PATCH /v1/food-items/:id/image`、`/v1/exercises/:id/image` | 120 秒      | 註解：「0（無限等待）在手機上若請求卡死會永遠沒有錯誤提示」                              |
| `image-transform`                  | `POST /v1/image-transforms`                                 | 300 秒      | 註解：不可設 `timeout: 0`，改給有限逾時讓使用者能重試                                    |

## 2. 上傳前驗證

`core/utils/imageUpload.ts` 提供兩個驗證函式，對齊後端限制但只是**先擋掉明顯不合規的檔案、省一趟往返**，實際型別仍由後端以 magic bytes 判定，不信任 `file.type`。

```mermaid
flowchart TB
    f["File"] --> k{"用途"}
    k -- 圖片 --> vi["validateImageUpload(file, maxBytes = 10 MB)"]
    k -- "素材庫（圖片或影片）" --> vm["validateMediaUpload(file)"]
    vi --> e1{"size = 0？"}
    e1 -- 是 --> m1["『不能上傳空白圖片檔案』"]
    e1 -- 否 --> t1{"MIME 在 jpeg／png／gif／webp？"}
    t1 -- 否 --> m2["『僅支援 JPEG、PNG、GIF、WebP 圖片』"]
    t1 -- 是 --> s1{"size > 上限？"}
    s1 -- 是 --> m3["『圖片大小超過限制（最大 N MB）』"]
    s1 -- 否 --> ok["通過（回傳 null）"]
```

| 上限           | 值                                                                |
| -------------- | ----------------------------------------------------------------- |
| 一般圖片       | 10 MB（`MAX_IMAGE_SIZE_BYTES`）                                   |
| 影片（素材庫） | 200 MB（`MAX_VIDEO_SIZE_BYTES`），MIME：`video/mp4`、`video/webm` |
| 圖片轉換原圖   | 50 MB（`image-transform` 傳入自己的 `maxBytes`）                  |

## 觀察

- `fileAPI.upload` 與 `adminFileAPI.upload` 都用 `timeout: 0`，而 `image-transform` 與食物／動作圖片的註解明確反對 `timeout: 0`（卡死時沒有錯誤提示、按鈕一直轉圈）。筆記圖片單檔上限 10 MB，影響較小，但行為不一致；是否為刻意取捨，要看後端 known-design-decisions 的「檔案上傳」條目，這裡沒有查證。
- 上傳錯誤在 note 由 Vditor handler 顯示 inline tip，`fileAPI` 本身不含任何 `ElMessage`，符合「api 層不含回饋訊息」的分層規則。
- `README.md` 把 `file` 描述為「檔案上傳」（`FILES` 模組），但前端沒有獨立的檔案頁面：使用者只在筆記編輯器裡間接使用，素材庫管理在 `/admin/files`（見 [admin 功能流程](./admin.md) §4）。

## 待確認

- `FileUploadResponse.url` 的格式（相對路徑或絕對網址）：`useNoteUpload` 用 `resolveApiUrl` 補 base URL，推測是相對於 API 根目錄的路徑，未讀後端確認。
- 後端的 `FILES` 模組權限與孤兒檔清理規則見後端 `features/file.md`；前端只在 admin 看到 `purge-orphans`。
