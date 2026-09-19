export interface AdminNotePendingQueryParams {
  page?: number
  per_page?: number
}

/** 對齊後端 NoteAdminReviewListRead（app/use_cases/note/schemas.py）。 */
export interface AdminNotePendingItem {
  id: number
  user_id: number
  title: string
  tags: string[] | null
  content_preview: string
  cover_image_url: string | null
  author_nickname: string | null
  created_at: string
  updated_at: string
}

/** approve/reject 回傳完整 NoteRead，這裡只取用得到的欄位，避免重複整份 note feature 型別。 */
export interface AdminNoteReviewResult {
  id: number
  visibility: string
}
