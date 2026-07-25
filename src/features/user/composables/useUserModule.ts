import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { userAPI } from '../api'
import type { AvailableModule } from '../types'

export interface UseUserModuleReturn {
  modules: Ref<AvailableModule[]>
  isLoadingModules: Ref<boolean>
  applyingModuleCode: Ref<string | null>
  fetchModules: () => Promise<void>
  applyModule: (moduleCode: string, moduleName: string) => Promise<void>
}

export function useUserModule(): UseUserModuleReturn {
  const modules = ref<AvailableModule[]>([])
  const isLoadingModules = ref(false)
  const applyingModuleCode = ref<string | null>(null)

  const fetchModules = async (): Promise<void> => {
    isLoadingModules.value = true
    try {
      const res = await userAPI.getModules()
      if (res.result) modules.value = res.data
    } catch (error) {
      modules.value = [] // 發生錯誤時清空列表
      showComposableApiErrorToast(error, '載入模組列表失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      isLoadingModules.value = false
    }
  }

  const applyModule = async (moduleCode: string, moduleName: string): Promise<void> => {
    if (applyingModuleCode.value !== null) return
    applyingModuleCode.value = moduleCode
    try {
      await ElMessageBox.confirm(`確定要申請開通「${moduleName}」嗎？`, '申請確認', {
        confirmButtonText: '確定申請',
        cancelButtonText: '取消',
        type: 'info',
      })

      const res = await userAPI.applyModule(moduleCode)
      if (res.result) {
        ElMessage.success(res.data?.detail || '申請已送出，請靜候管理員審核')
        await fetchModules()
      } else {
        ElMessage.error(res.message || '申請失敗')
      }
    } catch (error) {
      if (error === 'cancel' || error === 'close') return
      showComposableApiErrorToast(error, '申請失敗')
    } finally {
      applyingModuleCode.value = null
    }
  }

  onMounted(() => {
    void fetchModules()
  })

  return {
    modules,
    isLoadingModules,
    applyingModuleCode,
    fetchModules,
    applyModule,
  }
}
