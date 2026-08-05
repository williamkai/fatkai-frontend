import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'

import type {
  BodyMetricItem,
  BodyMetricQueryParams,
  BodyMetricSyncItem,
  BodyMetricSyncParams,
  CreateBodyMetricData,
  UpdateBodyMetricData,
  BodyMetricLatestParams,
} from '../types'

export const bodyMetricAPI = {
  create: (data: CreateBodyMetricData) => {
    return request.post<BodyMetricItem>('/v1/body-metrics/', data)
  },

  list: (params?: BodyMetricQueryParams) => {
    return request.get<PaginatedData<BodyMetricItem>>('/v1/body-metrics/', {
      params,
    })
  },

  /** 本地鏡像 Pull sync 用：依 updated_at 游標分頁取得異動（含已刪除） */
  sync: (params?: BodyMetricSyncParams) => {
    return request.get<PaginatedData<BodyMetricSyncItem>>('/v1/body-metrics/sync', {
      params,
    })
  },

  get_latest: (params?: BodyMetricLatestParams) => {
    return request.get<BodyMetricItem>('/v1/body-metrics/latest', {
      params,
    })
  },

  update: (id: number, data: UpdateBodyMetricData) => {
    return request.patch<BodyMetricItem>(`/v1/body-metrics/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/body-metrics/${id}`)
  },
}
