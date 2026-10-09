import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  AdminExerciseFileUploadItem,
  AdminExerciseItem,
  AdminExerciseQueryParams,
  ExerciseImageBulkSyncResult,
  ExerciseImageSyncResult,
} from '../types'

/** 批量同步要掃描全部公開項目的 Fork，可能超過預設 10 秒；逾時會讓前端誤報失敗但後端其實已提交 */
const BULK_SYNC_TIMEOUT_MS = 60000

export const adminExercisesAPI = {
  list: (params?: AdminExerciseQueryParams) => {
    return request.get<PaginatedData<AdminExerciseItem>>('/v1/admin/exercises/', { params })
  },

  upload: (id: number, file: File) => {
    const formData = new FormData()
    formData.append('file', file)

    return request.patch<AdminExerciseFileUploadItem>(`/v1/admin/exercises/${id}/image`, formData, {
      timeout: 0,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  },
  syncForkImages: (id: number) => {
    return request.post<ExerciseImageSyncResult>(`/v1/admin/exercises/${id}/image/sync-forks`)
  },
  bulkSyncForkImages: (dryRun: boolean) => {
    return request.post<ExerciseImageBulkSyncResult>('/v1/admin/exercises/image/sync-forks', null, {
      params: { dry_run: dryRun },
      timeout: BULK_SYNC_TIMEOUT_MS,
    })
  },
}
