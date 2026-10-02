import type { SystemModuleCode } from '@/core/types'

/** 使用者可寫入的可見性；對齊後端 NoteCreate/NoteUpdate 的 Literal["private","public"]。 */
export type NoteVisibility = 'private' | 'public'

/**
 * 後端實際回傳的完整可見性狀態；pending/rejected 只會由伺服器寫入（非 Admin 申請公開的審核流程），
 * 使用者無法直接設定這兩個值。對齊 app/shared/constants.py 的 NoteVisibility enum。
 */
export type NoteVisibilityState = NoteVisibility | 'pending' | 'rejected'

export interface NoteFileRead {
  url: string
  filename: string | null
  file_type: string | null
}

export interface NotePublicFileRead {
  url: string
  file_type: string | null
}

export interface NoteListRead {
  id: number
  title: string
  tags: string[] | null
  visibility: NoteVisibilityState
  content_preview: string
  cover_image_url: string | null
  created_at: string
  updated_at: string
}

export interface NoteRead {
  id: number
  title: string
  content: string
  tags: string[]
  visibility: NoteVisibilityState
  created_at: string
  updated_at: string
  images: NoteFileRead[]
}

export interface NoteCreate {
  title: string
  content: string
  tags?: string[]
  visibility?: NoteVisibility
}

export interface NoteUpdate {
  title?: string | null
  content?: string | null
  tags?: string[]
  visibility?: NoteVisibility
}

export interface NoteQueryParams {
  keyword?: string
  /** 精確標籤搜尋（對齊後端 NoteSearchParams.tag） */
  tag?: string
  /** 依可見性篩選；不帶則回傳本人全部筆記（對齊後端 NoteSearchParams.visibility） */
  visibility?: NoteVisibilityState
  page?: number
  per_page?: number
}

export interface NotePublicListRead {
  id: number
  title: string
  tags: string[] | null
  visibility: NoteVisibilityState
  content_preview: string
  cover_image_url: string | null
  author_nickname: string | null
  created_at: string
  updated_at: string
}

export interface NotePublicRead {
  id: number
  title: string
  content: string
  tags: string[] | null
  author_nickname: string | null
  created_at: string
  updated_at: string
  images: NotePublicFileRead[]
}

/**
 * 情境導覽主題（跨模組的使用情境）；對齊後端 app/use_cases/note/constants.py 的 GuideTopic，
 * 新增值時兩邊同步。值不得與 SystemModuleCode 撞名。
 */
export type NoteGuideTopic =
  | 'OVERVIEW'
  | 'WEIGHT_ENERGY_ANALYSIS'
  | 'WORKOUT_PROGRESS'
  | 'SPENDING_ANALYSIS'

/** 公開導覽文章類型：模組說明（系統模組代碼）或情境導覽（主題）；對齊後端 NoteGuideParams.type */
export type NoteGuideType = SystemModuleCode | NoteGuideTopic

export interface NotePublicQueryParams {
  keyword?: string
  /** 精確標籤搜尋（對齊後端 NoteSearchParams.tag），供導覽頁等場景篩選指定標籤的公開文章 */
  tag?: string
  page?: number
  per_page?: number
}

export interface CommentRead {
  id: number
  note_id: number
  parent_comment_id: number | null
  is_anonymous: boolean
  is_deleted: boolean
  author_nickname: string | null
  content: string | null
  created_at: string
  updated_at: string
}

export interface CommentThreadRead {
  comment: CommentRead
  replies: CommentRead[]
}

export interface CommentCreate {
  content: string
  parent_comment_id?: number | null
  is_anonymous?: boolean
}

export interface CommentUpdate {
  content: string
}

export interface CommentQueryParams {
  page?: number
  per_page?: number
}

/**
 * 對齊後端 app/features/note/constants.py 的 CommentEventType。
 * WebSocket 沒有 OpenAPI 這種機器可讀的規範能自動同步型別，這三個字串跟下面的
 * CommentPatch／CommentEvent 都是手動對齊後端 schema，後端改了要記得回來改這裡，
 * 否則不會有任何型別檢查或編譯錯誤提醒你漏改。
 */
export type CommentEventType = 'comment_created' | 'comment_updated' | 'comment_deleted'

/** comment_updated／comment_deleted 共用；對齊後端 CommentPatch（comment_schema.py） */
export interface CommentPatch {
  id: number
  note_id: number
  content: string | null
  is_deleted: boolean
  updated_at: string
}

/**
 * WebSocket 推播信封；comment_created 的 data 是完整 CommentRead，其餘是 CommentPatch。
 * 這個型別只在 useNoteComments.ts 的 handleRealtimeMessage() 裡被用來 JSON.parse 之後斷言，
 * 實際跑不跑得起來完全靠開發者手動保證跟後端一致，執行期沒有任何驗證（不像 REST 有 Pydantic 擋）。
 */
export interface CommentEvent {
  event: CommentEventType
  data: CommentRead | CommentPatch
}
