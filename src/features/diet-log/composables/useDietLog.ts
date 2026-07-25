import type { Ref } from 'vue'

import { DIET_LOG_BATCH_MAX_ITEMS } from '@/core/constants'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { formatDateLocal } from '@/core/utils/date'
import { dietLogAPI } from '../api'
import type { DailyDietDashboard, UpdateDietLogData, BatchCreateDietLogData } from '../types'

export interface UseDietLogReturn {
  loading: Ref<boolean>
  dashboard: Ref<DailyDietDashboard | null>
  selectedDate: Ref<string>
  fetchDietData: () => Promise<void>
  updateLog: (id: number, data: UpdateDietLogData) => Promise<void>
  createBatchLog: (data: BatchCreateDietLogData) => Promise<boolean>
  deleteLog: (id: number) => Promise<boolean>
}

export function useDietLog(): UseDietLogReturn {
  const loading = ref(false)
  const dashboard = ref<DailyDietDashboard | null>(null)
  const selectedDate = ref<string>(formatDateLocal())

  let fetchGen = 0

  const fetchDietData = async () => {
    if (!selectedDate.value) return
    const gen = ++fetchGen
    loading.value = true
    try {
      const res = await dietLogAPI.getDashboard({ target_date: selectedDate.value })
      if (gen !== fetchGen) return
      if (res.result) {
        dashboard.value = res.data
      }
    } catch (error) {
      if (gen !== fetchGen) return
      dashboard.value = null
      showComposableApiErrorToast(error, '載入資料失敗，請稍後再試', {
        silentCodes: ['RES_NOT_FOUND'],
      })
    } finally {
      if (gen === fetchGen) loading.value = false
    }
  }

  const createBatchLog = async (data: BatchCreateDietLogData) => {
    if (data.items.length === 0) {
      ElMessage.warning('請至少加入一筆食物')
      return false
    }
    if (data.items.length > DIET_LOG_BATCH_MAX_ITEMS) {
      ElMessage.warning(`單次最多送出 ${DIET_LOG_BATCH_MAX_ITEMS} 筆紀錄`)
      return false
    }
    try {
      const res = await dietLogAPI.createBatch(data)
      if (!res.result) {
        ElMessage.error(res.message || '新增紀錄失敗')
        return false
      }
      ElMessage.success('成功記錄飲食！')
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '新增紀錄失敗')
      return false
    }
  }

  const updateLog = async (id: number, data: UpdateDietLogData) => {
    try {
      const response = await dietLogAPI.update(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '更新失敗')
        return
      }
      ElMessage.success('更新成功')
      await fetchDietData()
    } catch (error) {
      showComposableApiErrorToast(error, '更新失敗')
    }
  }

  const deleteLog = async (id: number) => {
    return confirmAndDelete(
      async () => {
        const response = await dietLogAPI.delete(id)
        if (!response.result) {
          ElMessage.error(response.message || '刪除失敗')
          return false
        }
        return true
      },
      {
        message: '確定要刪除這筆紀錄嗎？數值將被扣除。',
        successMessage: '已刪除紀錄',
        afterSuccess: () => fetchDietData(),
      },
    )
  }

  watch(selectedDate, () => fetchDietData(), { immediate: true })

  return {
    loading,
    dashboard,
    selectedDate,
    fetchDietData,
    updateLog,
    createBatchLog,
    deleteLog,
  }
}
