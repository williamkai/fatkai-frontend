export interface AdminFileItem {
  id: number
  url: string
  filename: string | null
  file_type: string | null
  resource_type: string
  resource_id: number
  is_bound: boolean
  created_at: string
}

export interface PurgeOrphansResult {
  deleted_count: number
}
