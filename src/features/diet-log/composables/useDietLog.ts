import { formatDateLocal } from '@/core/date'
import { AppError } from '@/core/errors'
import { dietLogAPI } from '../api'
import type { DailyDietDashboard, UpdateDietLogData, BatchCreateDietLogData } from '../types'

export function useDietLog() {
  const loading = ref(false)
  const dashboard = ref<DailyDietDashboard | null>(null)
  const selectedDate = ref<string>(formatDateLocal())

  const fetchDietData = async () => {
    if (!selectedDate.value) return
    loading.value = true
    try {
      const res = await dietLogAPI.getDashboard({ target_date: selectedDate.value })
      if (res.result) {
        dashboard.value = res.data
      }
    } catch (error) {
      dashboard.value = null
      if (error instanceof AppError && !error.handled) {
        if (error.code === 'RES_NOT_FOUND') return
        ElMessage.error('載入資料失敗，請稍後再試')
      }
    } finally {
      loading.value = false
    }
  }

  const createBatchLog = async (data: BatchCreateDietLogData) => {
    try {
      await dietLogAPI.createBatch(data)
      ElMessage.success('成功記錄飲食！')
      return true
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('新增紀錄失敗')
      }
      return false
    }
  }

  const updateLog = async (id: number, data: UpdateDietLogData) => {
    try {
      await dietLogAPI.update(id, data)
      ElMessage.success('更新成功')
      await fetchDietData()
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('更新失敗')
      }
    }
  }

  const deleteLog = async (id: number) => {
    try {
      await ElMessageBox.confirm('確定要刪除這筆紀錄嗎？數值將被扣除。', '刪除確認', {
        confirmButtonText: '刪除',
        cancelButtonText: '取消',
        type: 'warning',
        center: true,
      })

      await dietLogAPI.delete(id)
      ElMessage.success('已刪除紀錄')
      await fetchDietData()
    } catch (error) {
      if (error === 'cancel') return
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('刪除失敗')
      }
    }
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
