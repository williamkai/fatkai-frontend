import request from '@/core/http/request'
import type { FinanceDashboard } from '../types'

export const financeDashboardAPI = {
  get: () => {
    return request.get<FinanceDashboard>('/v1/finance/dashboard/')
  },
}
