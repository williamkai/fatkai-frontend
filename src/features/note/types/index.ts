export interface NoteFileRead {
  url: string
  filename: string | null
  file_type: string | null
}

export interface NoteRead {
  id: number
  title: string
  content: string
  tags: string | null
  created_at: string
  updated_at: string
  images: NoteFileRead[] // 後端自動帶出的關聯圖片
}

export interface NoteCreate {
  title: string
  content: string
  tags?: string | null
}

export interface NoteUpdate {
  title?: string | null
  content?: string | null
  tags?: string | null
}

export interface NoteQueryParams {
  keyword?: string
  page?: number
  per_page?: number
}
