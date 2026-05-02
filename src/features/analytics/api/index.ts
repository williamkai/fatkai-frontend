import request from '@/core/http/request'
import type {
  AnalyticsWorkoutAggregationParams,
  AnalyticsWorkoutDashboardResponse,
  AnalyticsWorkoutFilterMetadataParams,
  AnalyticsWorkoutFilterMetadataResponse,
} from '../types'

export const analyticsAPI = {
  getWorkoutFiltersMetadata: (params: AnalyticsWorkoutFilterMetadataParams) => {
    return request.get<AnalyticsWorkoutFilterMetadataResponse>('/v1/workout-logs/filters/metadata', {
      params,
    })
  },
  getWorkoutDashboard: (data: AnalyticsWorkoutAggregationParams) => {
    return request.post<AnalyticsWorkoutDashboardResponse>('/v1/workout-logs/dashboard', data)
  },
}
