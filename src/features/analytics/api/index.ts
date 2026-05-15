import request from '@/core/http/request'
import type {
  AnalyticsWorkoutAggregationParams,
  AnalyticsWorkoutDashboardResponse,
  AnalyticsWorkoutFilterMetadataParams,
  AnalyticsWorkoutFilterMetadataResponse,
  DietAnalyticsParams,
  DietAnalyticsResponse,
} from '../types'

export const analyticsAPI = {
  getWorkoutFiltersMetadata: (params: AnalyticsWorkoutFilterMetadataParams) => {
    return request.get<AnalyticsWorkoutFilterMetadataResponse>(
      '/v1/workout-logs/filters/metadata',
      {
        params,
      },
    )
  },
  getWorkoutDashboard: (data: AnalyticsWorkoutAggregationParams) => {
    return request.post<AnalyticsWorkoutDashboardResponse>('/v1/workout-logs/dashboard', data)
  },
  getDietAnalytics: (params: DietAnalyticsParams) => {
    return request.get<DietAnalyticsResponse>('/v1/diet-logs/analytics', { params })
  },
}
