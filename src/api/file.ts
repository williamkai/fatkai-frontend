// src/api/file.ts
import request from '@/utils/request'

// ==========================================
//  1. Response Interfaces
// ==========================================

export interface FileUploadResponse {
  id: number
  url: string
  filename: string
}

// ==========================================
//  2. API Functions
// ==========================================

export const fileAPI = {
  /**
   * 上傳檔案 (支援圖片)
   * 內部自動封裝為 FormData (multipart/form-data)
   */
  upload: (file: File, resourceType: string = 'note') => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('resource_type', resourceType)

    return request.post<FileUploadResponse>('/v1/files/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  },
}
