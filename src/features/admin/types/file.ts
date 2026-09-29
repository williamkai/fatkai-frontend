export type FileBoundStatus = 'all' | 'bound' | 'orphan' | 'library'

export type FileMediaType = 'image' | 'video'

/** 對應後端 file_resources.purpose；library 不納入孤兒清除。 */
export type FilePurpose = 'attachment' | 'library'

export interface AdminFileQueryParams {
  page?: number
  per_page?: number
  bound_status?: FileBoundStatus
  keyword?: string
  media_type?: FileMediaType | null
}

export interface AdminFileItem {
  id: number
  url: string
  filename: string | null
  file_type: string | null
  purpose: FilePurpose
  is_bound: boolean
  created_at: string
}

export interface PurgeOrphansResult {
  deleted_count: number
  /** DB 已刪除但磁碟殘留、需人工清理的檔案 URL */
  failed_files: string[]
}
