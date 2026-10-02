import request from '@/core/http/request'
import type { ApiResponse, PaginatedData } from '@/core/types'
import type {
  CreateImageTransformData,
  ImageTransformListParams,
  ImageTransformOptions,
  ImageTransformRead,
} from '../types'

/** 上傳 multipart 的逾時（含手機慢網路上傳最大 50 MB 的原圖），逾時後由全域錯誤處理提示 */
export const UPLOAD_TIMEOUT_MS = 300_000

export const imageTransformAPI = {
  list: (params?: ImageTransformListParams) =>
    request.get<PaginatedData<ImageTransformRead>>('/v1/image-transforms', { params }),
  getById: (id: number) => request.get<ImageTransformRead>(`/v1/image-transforms/${id}`),
  delete: (id: number): Promise<ApiResponse<boolean>> =>
    request.delete<boolean>(`/v1/image-transforms/${id}`),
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
    // 不可設 timeout: 0：手機網路上傳卡住時請求永遠不結束，按鈕會一直轉圈；改給有限逾時讓使用者能重試
    return request.post<ImageTransformRead>('/v1/image-transforms', formData, {
      timeout: UPLOAD_TIMEOUT_MS,
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}
