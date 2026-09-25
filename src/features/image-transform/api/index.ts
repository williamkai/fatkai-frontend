import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  CreateImageTransformData,
  ImageTransformListParams,
  ImageTransformRead,
} from '../types'

export const imageTransformAPI = {
  list: (params?: ImageTransformListParams) =>
    request.get<PaginatedData<ImageTransformRead>>('/v1/image-transforms', { params }),
  getById: (id: number) => request.get<ImageTransformRead>(`/v1/image-transforms/${id}`),
  create: ({ file, style }: CreateImageTransformData) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('style', style)

    // 必須蓋掉 request 預設的 application/json，否則 axios 會把 FormData 轉成 JSON；
    // 瀏覽器環境下 axios 遇到 FormData 會移除這個值，改由瀏覽器自動帶上 boundary（同 fileAPI.upload）
    return request.post<ImageTransformRead>('/v1/image-transforms', formData, {
      timeout: 0,
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}
