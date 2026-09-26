import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  CreateImageTransformData,
  ImageTransformListParams,
  ImageTransformOptions,
  ImageTransformRead,
} from '../types'

export const imageTransformAPI = {
  list: (params?: ImageTransformListParams) =>
    request.get<PaginatedData<ImageTransformRead>>('/v1/image-transforms', { params }),
  getById: (id: number) => request.get<ImageTransformRead>(`/v1/image-transforms/${id}`),
  getOptions: () => request.get<ImageTransformOptions>('/v1/image-transforms/options'),
  create: ({ file, style_id, strength, steps, guidance_scale, seed }: CreateImageTransformData) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('style_id', String(style_id))
    // 省略的參數不送，由後端沿用風格預設（seed 預設也是 null 時隨機）
    if (strength !== undefined) formData.append('strength', String(strength))
    if (steps !== undefined) formData.append('steps', String(steps))
    if (guidance_scale !== undefined) formData.append('guidance_scale', String(guidance_scale))
    if (seed !== undefined) formData.append('seed', String(seed))

    // 必須蓋掉 request 預設的 application/json，否則 axios 會把 FormData 轉成 JSON；
    // 瀏覽器環境下 axios 遇到 FormData 會移除這個值，改由瀏覽器自動帶上 boundary（同 fileAPI.upload）
    return request.post<ImageTransformRead>('/v1/image-transforms', formData, {
      timeout: 0,
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}
