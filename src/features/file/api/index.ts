import request from '@/core/http/request'

export interface FileUploadResponse {
  id: number
  url: string
  filename: string
}

export const fileAPI = {
  upload: (file: File, resourceType: string = 'note') => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('resource_type', resourceType)

    return request.post<FileUploadResponse>('/v1/files/upload', formData, {
      timeout: 0,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  },
}
