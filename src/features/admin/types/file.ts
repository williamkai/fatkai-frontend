export type FileBoundStatus = 'all' | 'bound' | 'orphan'

export interface AdminFileQueryParams {
  page?: number
  per_page?: number
  bound_status?: FileBoundStatus
}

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
