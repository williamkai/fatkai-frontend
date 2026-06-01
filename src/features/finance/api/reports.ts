import request from '@/core/http/request'
import type { MonthlyReport, MonthlyReportParams, TrendReport, TrendReportParams } from '../types'

export const financeReportAPI = {
  getMonthly: (params: MonthlyReportParams) => {
    return request.get<MonthlyReport>('/v1/finance/reports/monthly', { params })
  },

  getTrend: (params?: TrendReportParams) => {
    return request.get<TrendReport>('/v1/finance/reports/trend', { params })
  },
}
