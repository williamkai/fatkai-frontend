import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'

import type {
  BodyMetricItem,
  BodyMetricQueryParams,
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
