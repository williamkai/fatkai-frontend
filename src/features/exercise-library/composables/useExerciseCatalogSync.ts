import type { ComputedRef, Ref } from 'vue'

import { useOnlineStatus } from '@/core/offline/useOnlineStatus'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { SystemModuleCode } from '@/core/types'
import { createOfflineExercise, listCatalog, searchCatalog } from '../offline/mirrorRepository'
import { pushAllPendingExercises } from '../offline/pushQueue'
import { syncFromServer } from '../offline/pullSync'
import type { ExerciseCatalogMirrorRecord, OfflineExerciseInput } from '../offline/types'

export interface UseExerciseCatalogSyncReturn {
  /** 瀏覽器實際連線狀態（單純 navigator.onLine），僅供 UI 顯示原因用 */
  isOnline: Ref<boolean>
  /** 使用者是否開啟這個模組的同步開關（純本機偏好） */
  isSyncEnabled: ComputedRef<boolean>
  /** 是否真的可以走線上路徑：連線正常「且」開關開啟 */
  shouldUseOnlinePath: ComputedRef<boolean>
  isSyncing: Ref<boolean>
  /** 離線挑選公開/私人動作（案例 A）用：本地目錄快取的關鍵字搜尋，不打 API */
  searchOffline: (keyword: string) => Promise<ExerciseCatalogMirrorRecord[]>
  listOffline: () => Promise<ExerciseCatalogMirrorRecord[]>
  /** 離線手打自訂動作（案例 B），比照線上建立一律變成公開項目 */
  createOffline: (input: OfflineExerciseInput) => Promise<ExerciseCatalogMirrorRecord>
  syncNow: () => Promise<void>
}

export function useExerciseCatalogSync(): UseExerciseCatalogSyncReturn {
  const { isOnline } = useOnlineStatus()
  const isSyncing = ref(false)

  const syncSettingsStore = useSyncSettingsStore()
  const isSyncEnabled = computed(() =>
    syncSettingsStore.isSyncEnabled(SystemModuleCode.EXERCISE_LIB),
  )
  const shouldUseOnlinePath = computed(() => isOnline.value && isSyncEnabled.value)

  const searchOffline = async (keyword: string): Promise<ExerciseCatalogMirrorRecord[]> =>
    searchCatalog(keyword)
  const listOffline = async (): Promise<ExerciseCatalogMirrorRecord[]> => listCatalog()

  const createOffline = async (
    input: OfflineExerciseInput,
  ): Promise<ExerciseCatalogMirrorRecord> => {
    return createOfflineExercise(input)
  }

  const syncNow = async (): Promise<void> => {
    if (isSyncing.value) return
    if (!shouldUseOnlinePath.value) return

    isSyncing.value = true
    try {
      await pushAllPendingExercises()
      try {
        await syncFromServer()
      } catch (error) {
        if (!(error instanceof AppError) || error.status !== 0) {
          showComposableApiErrorToast(error, '動作庫同步失敗，請稍後再試')
        }
      }
    } finally {
      isSyncing.value = false
    }
  }

  onMounted(() => {
    if (shouldUseOnlinePath.value) void syncNow()
  })

  watch(shouldUseOnlinePath, (canSync) => {
    if (canSync) void syncNow()
  })

  return {
    isOnline,
    isSyncEnabled,
    shouldUseOnlinePath,
    isSyncing,
    searchOffline,
    listOffline,
    createOffline,
    syncNow,
  }
}
