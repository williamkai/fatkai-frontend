import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { adminModuleAPI } from '../api'
import type {
  AccessLogQueryParams,
  CreateSystemModuleData,
  SystemModuleItem,
  UpdateSystemModuleData,
} from '../types'

export interface UseAdminModuleOptions {
  /** Auto-fetch module list on mount (for AdminModuleSetting). */
  autoFetchModules?: boolean
  /** Auto-fetch access logs on mount (for AdminModuleAudit). */
  autoFetchLogs?: boolean
}

export function useAdminModule(options?: UseAdminModuleOptions) {
  // --- 模組設定 ---
  const modules = ref<SystemModuleItem[]>([])
  const isLoadingModules = ref(false)

  const fetchModules = async () => {
    isLoadingModules.value = true
    try {
      const res = await adminModuleAPI.listModules()
      if (res.result) modules.value = res.data
    } catch (error) {
      modules.value = [] // 發生錯誤時清空資料
      showComposableApiErrorToast(error, '載入模組失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      isLoadingModules.value = false
    }
  }

  const createModule = async (data: CreateSystemModuleData) => {
    try {
      await adminModuleAPI.createModule(data)
      ElMessage.success('模組建立成功')
      await fetchModules()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '建立失敗')
      return false
    }
  }

  const updateModule = async (id: number, data: UpdateSystemModuleData) => {
    try {
      await adminModuleAPI.updateModule(id, data)
      ElMessage.success('模組更新成功')
      await fetchModules()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '更新失敗')
      return false
    }
  }

  const deleteModule = async (id: number, name: string) => {
    try {
      await ElMessageBox.confirm(`確定要刪除模組「${name}」嗎？相關權限將一併移除。`, '警告', {
        type: 'warning',
      })
      await adminModuleAPI.deleteModule(id)
      ElMessage.success('刪除成功')
      await fetchModules()
    } catch (error) {
      showComposableApiErrorToast(error, '刪除失敗')
    }
  }

  // --- 審核 ---
  const accessLogs = ref<import('../types').UserModuleAccessItem[]>([])
  const isLoadingLogs = ref(false)
  const totalLogs = ref(0)
  const logParams = reactive<AccessLogQueryParams>({
    page: 1,
    per_page: 10,
    status: '',
  })

  const fetchAccessLogs = async () => {
    isLoadingLogs.value = true
    try {
      const params = { ...logParams }
      if (!params.status) delete params.status
      const res = await adminModuleAPI.listAccessLogs(params)
      if (res.result) {
        accessLogs.value = res.data.items
        totalLogs.value = res.data.total
      }
    } catch (error) {
      accessLogs.value = [] // 發生錯誤時清空資料
      totalLogs.value = 0
      showComposableApiErrorToast(error, '載入審核清單失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      isLoadingLogs.value = false
    }
  }

  const grantModule = async (userId: number, moduleCode: string) => {
    try {
      await adminModuleAPI.grantModule(userId, moduleCode)
      ElMessage.success('已核准權限')
      await fetchAccessLogs()
    } catch (error) {
      showComposableApiErrorToast(error, '核准失敗')
    }
  }

  const revokeModule = async (userId: number, moduleCode: string) => {
    try {
      await ElMessageBox.confirm('確定要撤銷/拒絕此使用者的模組權限嗎？', '確認操作')
      await adminModuleAPI.revokeModule(userId, moduleCode)
      ElMessage.success('已撤銷/拒絕權限')
      await fetchAccessLogs()
    } catch (error) {
      showComposableApiErrorToast(error, '操作失敗')
    }
  }

  if (options?.autoFetchModules) {
    onMounted(() => {
      void fetchModules()
    })
  }
  if (options?.autoFetchLogs) {
    onMounted(() => {
      void fetchAccessLogs()
    })
  }

  return {
    // 模組設定
    modules,
    isLoadingModules,
    fetchModules,
    createModule,
    updateModule,
    deleteModule,
    // 審核
    accessLogs,
    isLoadingLogs,
    totalLogs,
    logParams,
    fetchAccessLogs,
    grantModule,
    revokeModule,
  }
}
