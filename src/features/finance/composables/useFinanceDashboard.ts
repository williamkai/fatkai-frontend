import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeDashboardAPI } from '../api'
import type { FinanceDashboard } from '../types'

export interface UseFinanceDashboardReturn {
  dashboard: Ref<FinanceDashboard | null>
  isLoading: Ref<boolean>
  fetchDashboard: () => Promise<void>
}

export function useFinanceDashboard(): UseFinanceDashboardReturn {
  const dashboard = ref<FinanceDashboard | null>(null)
  const isLoading = ref(false)
  let fetchGen = 0

  const fetchDashboard = async () => {
    const gen = ++fetchGen
    isLoading.value = true
    try {
      const res = await financeDashboardAPI.get()
      if (gen !== fetchGen) return
      if (res.result) dashboard.value = res.data
    } catch (error: unknown) {
      if (gen !== fetchGen) return
      showComposableApiErrorToast(error, '儀表板載入失敗')
    } finally {
      if (gen === fetchGen) isLoading.value = false
    }
  }

  onMounted(() => fetchDashboard())

  return { dashboard, isLoading, fetchDashboard }
}
