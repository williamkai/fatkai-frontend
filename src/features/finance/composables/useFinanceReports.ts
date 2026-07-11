import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeReportAPI } from '../api'
import type { MonthlyReport, TrendReport } from '../types'

export interface UseFinanceReportsReturn {
  monthlyReport: Ref<MonthlyReport | null>
  trendReport: Ref<TrendReport | null>
  isMonthlyLoading: Ref<boolean>
  isTrendLoading: Ref<boolean>
  selectedYear: Ref<number>
  selectedMonth: Ref<number>
  trendMonths: Ref<number>
  fetchMonthly: () => Promise<void>
  fetchTrend: () => Promise<void>
}

export function useFinanceReports(): UseFinanceReportsReturn {
  const now = new Date()
  const monthlyReport = ref<MonthlyReport | null>(null)
  const trendReport = ref<TrendReport | null>(null)
  const isMonthlyLoading = ref(false)
  const isTrendLoading = ref(false)
  const selectedYear = ref(now.getFullYear())
  const selectedMonth = ref(now.getMonth() + 1)
  const trendMonths = ref(6)

  let monthlyFetchGen = 0
  let trendFetchGen = 0

  const fetchMonthly = async () => {
    const gen = ++monthlyFetchGen
    isMonthlyLoading.value = true
    try {
      const res = await financeReportAPI.getMonthly({
        year: selectedYear.value,
        month: selectedMonth.value,
      })
      if (gen !== monthlyFetchGen) return
      if (res.result) monthlyReport.value = res.data
    } catch (error: unknown) {
      if (gen !== monthlyFetchGen) return
      showComposableApiErrorToast(error, '月報表載入失敗')
    } finally {
      if (gen === monthlyFetchGen) isMonthlyLoading.value = false
    }
  }

  const fetchTrend = async () => {
    const gen = ++trendFetchGen
    isTrendLoading.value = true
    try {
      const res = await financeReportAPI.getTrend({ months: trendMonths.value })
      if (gen !== trendFetchGen) return
      if (res.result) trendReport.value = res.data
    } catch (error: unknown) {
      if (gen !== trendFetchGen) return
      showComposableApiErrorToast(error, '趨勢報表載入失敗')
    } finally {
      if (gen === trendFetchGen) isTrendLoading.value = false
    }
  }

  onMounted(async () => {
    await Promise.all([fetchMonthly(), fetchTrend()])
  })

  watch([selectedYear, selectedMonth], () => fetchMonthly())
  watch(trendMonths, () => fetchTrend())

  return {
    monthlyReport,
    trendReport,
    isMonthlyLoading,
    isTrendLoading,
    selectedYear,
    selectedMonth,
    trendMonths,
    fetchMonthly,
    fetchTrend,
  }
}
