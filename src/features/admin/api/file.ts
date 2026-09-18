import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type { AdminFileItem, AdminFileQueryParams, FilePurpose, PurgeOrphansResult } from '../types'

export const adminFileAPI = {
  list: (params?: AdminFileQueryParams) => {
    return request.get<PaginatedData<AdminFileItem>>('/v1/admin/files/', { params })
  },

  // 素材庫上傳；影片可達 200 MB，必須關掉全域 timeout（見 known-design-decisions「檔案上傳」）
  upload: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)

    return request.post<AdminFileItem>('/v1/admin/files/upload', formData, {
      timeout: 0,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  },

  updatePurpose: (id: number, purpose: FilePurpose) => {
    return request.patch<AdminFileItem>(`/v1/admin/files/${id}`, { purpose })
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/admin/files/${id}`)
  },

  purgeOrphans: () => {
    return request.delete<PurgeOrphansResult>('/v1/admin/files/purge-orphans')
  },
}
