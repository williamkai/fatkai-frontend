import { AppError } from '@/core/errors'
import { userAPI } from '../api'
import type { AvailableModule } from '../types'

export function useUserModule() {
  const modules = ref<AvailableModule[]>([])
  const isLoadingModules = ref(false)

  const fetchModules = async () => {
    isLoadingModules.value = true
    try {
      const res = await userAPI.getModules()
      if (res.result) modules.value = res.data
    } catch (error) {
      modules.value = [] // 發生錯誤時清空列表
      if (error instanceof AppError && !error.handled) {
        if (error.code === 'RES_NOT_FOUND') return
        ElMessage.error('載入模組列表失敗')
      }
    } finally {
      isLoadingModules.value = false
    }
  }

  const applyModule = async (moduleCode: string, moduleName: string) => {
    try {
      await ElMessageBox.confirm(`確定要申請開通「${moduleName}」嗎？`, '申請確認', {
        confirmButtonText: '確定申請',
        cancelButtonText: '取消',
        type: 'info',
      })

      await userAPI.applyModule(moduleCode)
      ElMessage.success('申請已送出，請靜候管理員審核')
      await fetchModules()
    } catch (error) {
      if (error === 'cancel') return
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('申請失敗')
      }
    }
  }

  onMounted(() => {
    void fetchModules()
  })

  return {
    modules,
    isLoadingModules,
    fetchModules,
    applyModule,
  }
}
