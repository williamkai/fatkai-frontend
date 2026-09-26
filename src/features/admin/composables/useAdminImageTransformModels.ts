import type { ComputedRef, Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { adminImageTransformAPI } from '../api'
import type { ImageTransformModelFile, ImageTransformModelInventory } from '../types'
import { filterSd15Models } from '../utils/imageTransformParams'

export interface UseAdminImageTransformModelsReturn {
  inventory: Ref<ImageTransformModelInventory | null>
  isLoading: Ref<boolean>
  /** 可當主模型的 SD 1.5 checkpoint */
  checkpoints: ComputedRef<ImageTransformModelFile[]>
  /** 可掛載的 SD 1.5 LoRA */
  loras: ComputedRef<ImageTransformModelFile[]>
  /** 已確認 worker 未上線（尚未載入或載入失敗時為 false，不誤報） */
  isWorkerOffline: ComputedRef<boolean>
  fetchModels: () => Promise<void>
}

export function useAdminImageTransformModels(): UseAdminImageTransformModelsReturn {
  const inventory = ref<ImageTransformModelInventory | null>(null)
  const isLoading = ref(false)
  const guard = useAsyncGuard()

  const models = computed(() => inventory.value?.models ?? [])
  const checkpoints = computed(() => filterSd15Models(models.value, 'checkpoint'))
  const loras = computed(() => filterSd15Models(models.value, 'lora'))
  const isWorkerOffline = computed(() => inventory.value?.worker_online === false)

  const fetchModels = async (): Promise<void> => {
    isLoading.value = true
    // 過期（已有較新的請求）或已卸載時不動 isLoading，交給最新一次請求收尾
    let isCurrent = true
    try {
      const result = await guard.run(() => adminImageTransformAPI.listModels())
      if (!result.ok) {
        isCurrent = false
        return
      }
      if (result.value.result) inventory.value = result.value.data
      else ElMessage.error(result.value.message || '載入模型清單失敗')
    } catch (error) {
      showComposableApiErrorToast(error, '載入模型清單失敗')
    } finally {
      if (isCurrent) isLoading.value = false
    }
  }

  onMounted(() => {
    void fetchModels()
  })

  return { inventory, isLoading, checkpoints, loras, isWorkerOffline, fetchModels }
}
