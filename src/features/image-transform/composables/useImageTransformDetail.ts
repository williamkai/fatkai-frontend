import type { Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { imageTransformAPI } from '../api'
import type { ImageTransformRead } from '../types'
import { useImageTransformPoller } from './useImageTransformPoller'

export interface UseImageTransformDetailReturn {
  job: Ref<ImageTransformRead | null>
  isLoading: Ref<boolean>
  /** Job 不存在或不屬於自己（404 RES_NOT_FOUND 全域靜音，由頁面顯示找不到） */
  notFound: Ref<boolean>
  /** 輪詢因錯誤中斷，Job 仍為 pending；頁面提供手動重新整理 */
  isPollInterrupted: Ref<boolean>
  isPolling: Ref<boolean>
  isRefreshing: Ref<boolean>
  fetchJob: () => Promise<void>
  /** 手動重新整理：輪詢中就立刻補查一次（不重設退避），輪詢已中斷則重新載入並恢復輪詢 */
  refreshJob: () => Promise<void>
}

function isNotFoundError(error: unknown): boolean {
  return error instanceof AppError && error.code === 'RES_NOT_FOUND'
}

export function useImageTransformDetail(jobId: number): UseImageTransformDetailReturn {
  const job = ref<ImageTransformRead | null>(null)
  const isLoading = ref(false)
  const notFound = ref(false)
  const isPollInterrupted = ref(false)
  const isRefreshing = ref(false)

  /** 讀一次並更新狀態；回傳 Job 是否仍為 pending（出錯時為 false） */
  const loadOnce = async (): Promise<boolean> => {
    try {
      const res = await imageTransformAPI.getById(jobId)
      if (!res.result) {
        ElMessage.error(res.message || '載入轉換紀錄失敗')
        isPollInterrupted.value = job.value?.status === 'pending'
        return false
      }
      job.value = res.data
      isPollInterrupted.value = false
      return res.data.status === 'pending'
    } catch (error) {
      if (isNotFoundError(error)) {
        notFound.value = true
        job.value = null
        return false
      }
      showComposableApiErrorToast(error, '載入轉換紀錄失敗')
      isPollInterrupted.value = job.value?.status === 'pending'
      return false
    }
  }

  const { isPolling, start, stop, runNow } = useImageTransformPoller(loadOnce)

  const fetchJob = async (): Promise<void> => {
    if (!Number.isInteger(jobId) || jobId <= 0) {
      notFound.value = true
      return
    }
    stop()
    isLoading.value = true
    try {
      const stillPending = await loadOnce()
      if (stillPending) start()
    } finally {
      isLoading.value = false
    }
  }

  const refreshJob = async (): Promise<void> => {
    if (isRefreshing.value) return
    isRefreshing.value = true
    try {
      if (isPolling.value) await runNow()
      else await fetchJob()
    } finally {
      isRefreshing.value = false
    }
  }

  onMounted(() => {
    void fetchJob()
  })

  return {
    job,
    isLoading,
    notFound,
    isPollInterrupted,
    isPolling,
    isRefreshing,
    fetchJob,
    refreshJob,
  }
}
