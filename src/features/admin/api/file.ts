import request from '@/core/http/request'
import type { AdminFileItem, PurgeOrphansResult } from '../types'

export const adminFileAPI = {
  list: () => {
    return request.get<AdminFileItem[]>('/v1/files/')
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/files/${id}`)
  },

  purgeOrphans: () => {
    return request.delete<PurgeOrphansResult>('/v1/files/purge-orphans')
  },
}
