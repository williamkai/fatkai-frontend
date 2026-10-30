import request from '@/core/http/request'

export interface FileUploadResponse {
  id: number
  url: string
  filename: string | null
}

/** 上傳逾時 5 分鐘：不沿用全域十秒，也不設無限，避免卡住的上傳讓儲存鎖永遠不解除 */
export const FILE_UPLOAD_TIMEOUT_MS = 300_000

export const fileAPI = {
  upload: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)

    return request.post<FileUploadResponse>('/v1/files/upload', formData, {
      timeout: FILE_UPLOAD_TIMEOUT_MS,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  },
}
