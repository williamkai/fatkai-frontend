import request from '@/core/request'
import type { PaginatedData } from '@/core/types'

import type {
  BodyMetricItem,
  BodyMetricQueryParams,
  CreateBodyMetricData,
  UpdateBodyMetricData,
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

  update: (id: number, data: UpdateBodyMetricData) => {
    return request.patch<BodyMetricItem>(`/v1/body-metrics/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/body-metrics/${id}`)
  },
}
