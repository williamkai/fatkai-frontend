import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  CreateExerciseData,
  ExerciseImageUploadResult,
  ExerciseItem,
  ExerciseQueryParams,
  ExerciseSyncItem,
  ExerciseSyncParams,
  UpdateExerciseData,
} from '../types'

export const exerciseAPI = {
  create: (data: CreateExerciseData) => {
    return request.post<ExerciseItem>('/v1/exercises/', data)
  },

  list: (params?: ExerciseQueryParams) => {
    return request.get<PaginatedData<ExerciseItem>>('/v1/exercises/', {
      params,
    })
  },

  /** 本地目錄快取 Pull sync 用：依 updated_at 游標分頁取得異動（所有 Public + 自己的 Private，含已刪除） */
  sync: (params?: ExerciseSyncParams) => {
    return request.get<PaginatedData<ExerciseSyncItem>>('/v1/exercises/sync', {
      params,
    })
  },

  getById: (id: number) => {
    return request.get<ExerciseItem>(`/v1/exercises/${id}`)
  },

  update: (id: number, data: UpdateExerciseData) => {
    return request.patch<ExerciseItem>(`/v1/exercises/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/exercises/${id}`)
  },

  uploadImage: (id: number, file: File) => {
    const formData = new FormData()
    formData.append('file', file)

    return request.patch<ExerciseImageUploadResult>(`/v1/exercises/${id}/image`, formData, {
      // 0（無限等待）在手機上若請求卡死會永遠沒有錯誤提示；給足夠大檔案上傳的時間，
      // 但仍要有上限，卡住時才會逾時報錯讓使用者知道、按鈕也才會恢復可再試一次。
      timeout: 120000,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  },
}
