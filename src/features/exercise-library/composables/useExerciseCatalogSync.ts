import type { ComputedRef, Ref } from 'vue'

import { useIsPwaStandalone } from '@/core/offline/useIsPwaStandalone'
import { useOnlineStatus } from '@/core/offline/useOnlineStatus'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { SystemModuleCode } from '@/core/types'
import {
  createOfflineExercise,
  listCatalog,
  searchCatalog,
  updateLocalFields,
} from '../offline/mirrorRepository'
import { pushAllPendingExercises } from '../offline/pushQueue'
import { syncFromServer } from '../offline/pullSync'
import type { ExerciseCatalogMirrorRecord, OfflineExerciseInput } from '../offline/types'

export interface UseExerciseCatalogSyncReturn {
  /** 瀏覽器實際連線狀態（單純 navigator.onLine），僅供 UI 顯示原因用 */
  isOnline: Ref<boolean>
  /** 裝置是否為已安裝的 PWA standalone；手動同步按鈕應以此決定要不要顯示，見 shouldUseOnlinePath 的說明 */
  isPwaStandalone: Ref<boolean>
  /** 使用者是否開啟這個模組的同步開關（純本機偏好） */
  isSyncEnabled: ComputedRef<boolean>
  /** 是否真的可以走線上路徑：僅已安裝 PWA 才需要本機目錄快取，非 PWA 分頁一律視為已同步、不執行
   *  pull（避免把伺服器資料寫進非 PWA 分頁的 Dexie，違反「本地儲存僅限 PWA」原則），
   *  連線正常「且」同步開關開啟才允許 */
  shouldUseOnlinePath: ComputedRef<boolean>
  isSyncing: Ref<boolean>
  /** 離線挑選公開/私人動作（案例 A）用：本地目錄快取的關鍵字搜尋，不打 API */
  searchOffline: (keyword: string) => Promise<ExerciseCatalogMirrorRecord[]>
  listOffline: () => Promise<ExerciseCatalogMirrorRecord[]>
  /** 離線手打自訂動作（案例 B），比照線上建立一律變成公開項目 */
  createOffline: (input: OfflineExerciseInput) => Promise<ExerciseCatalogMirrorRecord>
  /** Partial 更新本機鏡像單一列的欄位；服務本機草稿的直接編輯，以及線上編輯成功後回頭同步
   *  本機快取，兩者共用同一支函式（見 mirrorRepository.ts::updateLocalFields 的說明） */
  updateOffline: (clientUuid: string, fields: Partial<OfflineExerciseInput>) => Promise<void>
  syncNow: () => Promise<void>
}

export function useExerciseCatalogSync(): UseExerciseCatalogSyncReturn {
  const { isOnline } = useOnlineStatus()
  const { isPwaStandalone } = useIsPwaStandalone()
  const isSyncing = ref(false)

  const syncSettingsStore = useSyncSettingsStore()
  const isSyncEnabled = computed(() =>
    syncSettingsStore.isSyncEnabled(SystemModuleCode.EXERCISE_LIB),
  )
  const shouldUseOnlinePath = computed(
    () => isPwaStandalone.value && isOnline.value && isSyncEnabled.value,
  )

  const searchOffline = async (keyword: string): Promise<ExerciseCatalogMirrorRecord[]> =>
    searchCatalog(keyword)
  const listOffline = async (): Promise<ExerciseCatalogMirrorRecord[]> => listCatalog()

  const createOffline = async (
    input: OfflineExerciseInput,
  ): Promise<ExerciseCatalogMirrorRecord> => {
    return createOfflineExercise(input)
  }

  const updateOffline = async (
    clientUuid: string,
    fields: Partial<OfflineExerciseInput>,
  ): Promise<void> => {
    await updateLocalFields(clientUuid, fields)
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

  // 背景自動同步（App 啟動／斷線恢復時的 push + 有更新才 pull）統一由 syncOrchestrator.ts 負責，
  // 不在這裡的 mount／shouldUseOnlinePath 變動時重複觸發；syncNow() 保留給手動「立即同步」按鈕呼叫。

  return {
    isOnline,
    isPwaStandalone,
    isSyncEnabled,
    shouldUseOnlinePath,
    isSyncing,
    searchOffline,
    listOffline,
    createOffline,
    updateOffline,
    syncNow,
  }
}
