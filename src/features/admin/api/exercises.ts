import request from '@/core/http/request'
import type { AdminExerciseFileUploadItem, ExerciseImageSyncResult } from '../types'

export const adminExercisesAPI = {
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
}
