import request from '@/core/http/request'

export interface FileUploadResponse {
  id: number
  url: string
  filename: string | null
}

export const fileAPI = {
  upload: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)

    return request.post<FileUploadResponse>('/v1/files/upload', formData, {
      timeout: 0,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  },
}
