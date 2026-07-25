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
  let modulesFetchGen = 0

  const fetchModules = async (): Promise<void> => {
    const gen = ++modulesFetchGen
    isLoadingModules.value = true
    try {
      const res = await adminModuleAPI.listModules()
      if (gen !== modulesFetchGen) return
      if (res.result) modules.value = res.data
    } catch (error) {
      if (gen !== modulesFetchGen) return
      modules.value = [] // 發生錯誤時清空資料
      showComposableApiErrorToast(error, '載入模組失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      if (gen === modulesFetchGen) isLoadingModules.value = false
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

  const openModuleEdit = (item: SystemModuleItem): void => {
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
  const accessLogs = ref<UserModuleAccessItem[]>([])
  const isLoadingLogs = ref(false)
  const isSavingAccess = ref(false)
  const totalLogs = ref(0)
  const logParams = reactive<AccessLogQueryParams>({
    page: 1,
    per_page: 10,
    status: '',
  })

  let accessLogsFetchGen = 0

  const fetchAccessLogs = async (): Promise<void> => {
    const gen = ++accessLogsFetchGen
    isLoadingLogs.value = true
    try {
      const params = { ...logParams }
      if (!params.status) delete params.status
      const res = await adminModuleAPI.listAccessLogs(params)
      if (gen !== accessLogsFetchGen) return
      if (res.result) {
        accessLogs.value = res.data.items
        totalLogs.value = res.data.total
      }
    } catch (error) {
      if (gen !== accessLogsFetchGen) return
      accessLogs.value = [] // 發生錯誤時清空資料
      totalLogs.value = 0
      showComposableApiErrorToast(error, '載入審核清單失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      if (gen === accessLogsFetchGen) isLoadingLogs.value = false
    }
  }

  const changeLogStatus = (status: string): void => {
    logParams.status = status
    logParams.page = 1
    void fetchAccessLogs()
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
      ElMessage.success(isReject ? '已拒絕申請' : '已撤銷權限')
      await fetchAccessLogs()
    } catch (error) {
      showComposableApiErrorToast(error, '操作失敗')
    } finally {
      isSavingAccess.value = false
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
    isSavingAccess,
    totalLogs,
    logParams,
    fetchAccessLogs,
    changeLogStatus,
    grantModule,
    revokeModule,
  }
}
