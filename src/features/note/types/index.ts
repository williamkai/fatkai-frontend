export type NoteVisibility = 'private' | 'public'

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
  visibility: NoteVisibility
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
  visibility: NoteVisibility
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
  page?: number
  per_page?: number
}

export interface NotePublicListRead {
  id: number
  title: string
  tags: string[] | null
  visibility: NoteVisibility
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
  author_uuid: string | null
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

/** 對齊後端 app/features/note/constants.py 的 CommentEventType */
export type CommentEventType = 'comment_created' | 'comment_updated' | 'comment_deleted'

/** comment_updated／comment_deleted 共用；對齊後端 CommentPatch */
export interface CommentPatch {
  id: number
  note_id: number
  content: string | null
  is_deleted: boolean
  updated_at: string
}

/** WebSocket 推播信封；comment_created 的 data 是完整 CommentRead，其餘是 CommentPatch */
export interface CommentEvent {
  event: CommentEventType
  data: CommentRead | CommentPatch
}
