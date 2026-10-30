import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { adminModuleAPI } from '../api'
import type {
  AccessLogQueryParams,
  SystemModuleItem,
  UpdateSystemModuleData,
  UserModuleAccessItem,
} from '../types'

export interface UseAdminModuleOptions {
  /** Auto-fetch module list on mount (for AdminModuleSetting). */
  autoFetchModules?: boolean
  /** Auto-fetch access logs on mount (for AdminModuleAudit). */
  autoFetchLogs?: boolean
}

export interface AdminModuleEditForm {
  id: number
  code: string
  name: string
  description: string
  is_active: boolean
}

export interface UseAdminModuleReturn {
  modules: Ref<SystemModuleItem[]>
  isLoadingModules: Ref<boolean>
  isSavingModule: Ref<boolean>
  showModuleDialog: Ref<boolean>
  moduleForm: AdminModuleEditForm
  fetchModules: () => Promise<void>
  updateModule: (id: number, data: UpdateSystemModuleData) => Promise<boolean>
  openModuleEdit: (item: SystemModuleItem) => void
  submitModuleAndClose: () => Promise<void>
  accessLogs: Ref<UserModuleAccessItem[]>
  isLoadingLogs: Ref<boolean>
  loadErrorLogs: Ref<boolean>
  isSavingAccess: Ref<boolean>
  totalLogs: Ref<number>
  logParams: AccessLogQueryParams
  fetchAccessLogs: () => Promise<void>
  changeLogStatus: (status: string) => void
  grantModule: (userId: number, moduleCode: string) => Promise<void>
  revokeModule: (
    userId: number,
    moduleCode: string,
    status: UserModuleAccessItem['status'],
  ) => Promise<void>
  isSavingBulkGrant: Ref<boolean>
  grantModuleBulk: (moduleCode: string, userIds: number[]) => Promise<boolean>
}

export function useAdminModule(options?: UseAdminModuleOptions): UseAdminModuleReturn {
  // --- 模組設定 ---
  const modules = ref<SystemModuleItem[]>([])
  const isLoadingModules = ref(false)
  const isSavingModule = ref(false)
  const showModuleDialog = ref(false)
  const moduleForm = reactive<AdminModuleEditForm>({
    id: 0,
    code: '',
    name: '',
    description: '',
    is_active: true,
  })
  const modulesGuard = useAsyncGuard()

  const fetchModules = async (): Promise<void> => {
    isLoadingModules.value = true
    try {
      const result = await modulesGuard.run(() => adminModuleAPI.listModules())
      if (!result.ok) return // 已有更新一次 fetchModules() 呼叫，這次的 loading 狀態交給那次收尾
      if (result.value.result) modules.value = result.value.data
      isLoadingModules.value = false
    } catch (error) {
      // run() 只有在「這次呼叫仍是最新一次」時才會重新拋出，能走到這裡就代表不是過期呼叫
      modules.value = [] // 發生錯誤時清空資料
      showComposableApiErrorToast(error, '載入模組失敗', { silentCodes: ['RES_NOT_FOUND'] })
      isLoadingModules.value = false
    }
  }

  const updateModule = async (id: number, data: UpdateSystemModuleData): Promise<boolean> => {
    try {
      const response = await adminModuleAPI.updateModule(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '更新失敗')
        return false
      }
      ElMessage.success('模組更新成功')
      await fetchModules()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '更新失敗')
      return false
    }
  }

  // 開啟編輯時的啟用狀態，用來判斷這次送出是不是「由啟用改為停用」
  let moduleWasActive = false

  const openModuleEdit = (item: SystemModuleItem): void => {
    moduleWasActive = item.is_active
    moduleForm.id = item.id
    moduleForm.code = item.code
    moduleForm.name = item.name
    moduleForm.description = item.description || ''
    moduleForm.is_active = item.is_active
    showModuleDialog.value = true
  }

  const submitModuleAndClose = async (): Promise<void> => {
    if (isSavingModule.value) return

    if (!moduleForm.name.trim()) {
      ElMessage.warning('請填寫模組名稱')
      return
    }
    isSavingModule.value = true
    try {
      // 停用會讓所有已授權的一般使用者立即無法使用（Admin 除外，ADR-0010），送出前先確認
      if (moduleWasActive && !moduleForm.is_active) {
        try {
          await ElMessageBox.confirm(
            '停用後所有一般使用者立即無法使用此模組（Admin 除外）；授權會保留，重新啟用即恢復。確定要停用嗎？',
            '確認停用模組',
            { type: 'warning' },
          )
        } catch {
          return
        }
      }
      const isSuccess = await updateModule(moduleForm.id, {
        name: moduleForm.name,
        description: moduleForm.description,
        is_active: moduleForm.is_active,
      })
      if (isSuccess) {
        showModuleDialog.value = false
      }
    } finally {
      isSavingModule.value = false
    }
  }

  // --- 審核 ---
  const isSavingAccess = ref(false)

  // status 為空字串時不送這個 query key，語意上等同「不篩選」
  const listAccessLogs = (params: AccessLogQueryParams) => {
    const cleaned = { ...params }
    if (!cleaned.status) delete cleaned.status
    return adminModuleAPI.listAccessLogs(cleaned)
  }

  const {
    list: accessLogs,
    total: totalLogs,
    isLoading: isLoadingLogs,
    loadError: loadErrorLogs,
    queryParams: logParams,
    fetchData: fetchAccessLogs,
    handleSearch: searchAccessLogs,
  } = useBaseList<UserModuleAccessItem, AccessLogQueryParams>(
    { list: listAccessLogs },
    { page: 1, per_page: 10, status: '' },
  )

  const changeLogStatus = (status: string): void => {
    logParams.status = status
    searchAccessLogs()
  }

  const grantModule = async (userId: number, moduleCode: string): Promise<void> => {
    if (isSavingAccess.value) return

    isSavingAccess.value = true
    try {
      const response = await adminModuleAPI.grantModule(userId, moduleCode)
      if (!response.result) {
        ElMessage.error(response.message || '核准失敗')
        return
      }
      ElMessage.success('已核准權限')
      await fetchAccessLogs()
    } catch (error) {
      showComposableApiErrorToast(error, '核准失敗')
    } finally {
      isSavingAccess.value = false
    }
  }

  const revokeModule = async (
    userId: number,
    moduleCode: string,
    status: UserModuleAccessItem['status'],
  ): Promise<void> => {
    if (isSavingAccess.value) return

    const isReject = status === 'pending'
    isSavingAccess.value = true
    try {
      await ElMessageBox.confirm(
        isReject ? '確定要拒絕此申請嗎？' : '確定要撤銷此模組權限嗎？',
        '確認操作',
      )
      const response = await adminModuleAPI.revokeModule(userId, moduleCode)
      if (!response.result) {
        ElMessage.error(response.message || '操作失敗')
        return
      }
      ElMessage.success(response.data.status === 'rejected' ? '已拒絕申請' : '已撤銷權限')
      await fetchAccessLogs()
    } catch (error) {
      showComposableApiErrorToast(error, '操作失敗')
    } finally {
      isSavingAccess.value = false
    }
  }

  const isSavingBulkGrant = ref(false)

  const grantModuleBulk = async (moduleCode: string, userIds: number[]): Promise<boolean> => {
    if (isSavingBulkGrant.value) return false

    isSavingBulkGrant.value = true
    try {
      const response = await adminModuleAPI.grantModuleBulk({
        module_code: moduleCode,
        user_ids: userIds,
      })
      if (!response.result) {
        ElMessage.error(response.message || '批量開通失敗')
        return false
      }
      const { granted_count, already_active_count, failed_count, total_user_count } = response.data
      const parts = [`已開通 ${granted_count} 位`]
      if (already_active_count > 0) parts.push(`${already_active_count} 位原本就已開通`)
      if (failed_count > 0) parts.push(`${failed_count} 位處理失敗`)
      const summary = `共 ${total_user_count} 位：${parts.join('，')}`
      if (failed_count > 0) {
        ElMessage.warning(summary)
      } else {
        ElMessage.success(summary)
      }
      await fetchAccessLogs()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '批量開通失敗')
      return false
    } finally {
      isSavingBulkGrant.value = false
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
    isSavingModule,
    showModuleDialog,
    moduleForm,
    fetchModules,
    updateModule,
    openModuleEdit,
    submitModuleAndClose,
    // 審核
    accessLogs,
    isLoadingLogs,
    loadErrorLogs,
    isSavingAccess,
    totalLogs,
    logParams,
    fetchAccessLogs,
    changeLogStatus,
    grantModule,
    revokeModule,
    isSavingBulkGrant,
    grantModuleBulk,
  }
}
