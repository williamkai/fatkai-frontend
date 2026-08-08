import type { ComputedRef, Ref } from 'vue'

import { useIsPwaStandalone } from '@/core/offline/useIsPwaStandalone'
import { useOnlineStatus } from '@/core/offline/useOnlineStatus'
import { isServerUnreachable } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { SystemModuleCode } from '@/core/types'
import type { FoodCatalogMirrorRecord } from '@/features/food-library/offline/types'
import { calculateOfflineDietNutrients } from '../offline/nutritionCalculator'
import {
  createDraft,
  deleteDraft,
  listPending,
  setDraftStatus,
  updateDraft,
} from '../offline/mirrorRepository'
import { pushAllPendingDietLogs } from '../offline/pushQueue'
import { syncFromServer } from '../offline/pullSync'
import type { DietLogMirrorRecord, OfflineDietLogInput } from '../offline/types'
import type { MealType } from '../types'

export interface UseDietLogSyncReturn {
  isOnline: Ref<boolean>
  isSyncEnabled: ComputedRef<boolean>
  shouldUseOnlinePath: ComputedRef<boolean>
  isSyncing: Ref<boolean>
  drafts: Ref<DietLogMirrorRecord[]>
  pendingCount: ComputedRef<number>
  refreshDrafts: () => Promise<void>
  /** `food` 是使用者離線挑選或手打的本地食物紀錄（案例 A：已有 serverId；案例 B：尚未推送） */
  createOffline: (params: {
    recordAt: string
    mealType: MealType
    servingCount: number
    food: FoodCatalogMirrorRecord
  }) => Promise<void>
  updateOffline: (
    clientUuid: string,
    params: { recordAt: string; mealType: MealType; servingCount: number } & Partial<
      Pick<
        OfflineDietLogInput,
        'loggedCalories' | 'loggedProtein' | 'loggedFat' | 'loggedCarbs' | 'loggedSodium'
      >
    >,
  ) => Promise<void>
  deleteOffline: (clientUuid: string) => Promise<void>
  syncNow: () => Promise<void>
  retryBlocked: (clientUuid: string) => Promise<void>
}

export function useDietLogSync(): UseDietLogSyncReturn {
  const { isOnline } = useOnlineStatus()
  const { isPwaStandalone } = useIsPwaStandalone()
  const isSyncing = ref(false)
  const drafts = ref<DietLogMirrorRecord[]>([])
  const pendingCount = computed(() => drafts.value.length)

  const syncSettingsStore = useSyncSettingsStore()
  const serverAvailabilityStore = useServerAvailabilityStore()
  const isSyncEnabled = computed(() => syncSettingsStore.isSyncEnabled(SystemModuleCode.DIET_LOG))
  // 非 PWA standalone 一律強制走線上路徑，不看同步開關；真的斷線就讓 API 呼叫失敗，不 fallback 寫本地。
  // PWA standalone：連不上伺服器（見 stores/serverAvailability.ts）時後續新操作直接走本機草稿，
  // 不用每次都白等一次注定失敗的 API 逾時。
  const shouldUseOnlinePath = computed(() =>
    isPwaStandalone.value
      ? isOnline.value && isSyncEnabled.value && serverAvailabilityStore.isServerAvailable
      : true,
  )

  const refreshDrafts = async (): Promise<void> => {
    drafts.value = await listPending()
  }

  const createOffline: UseDietLogSyncReturn['createOffline'] = async ({
    recordAt,
    mealType,
    servingCount,
    food,
  }) => {
    const nutrients = calculateOfflineDietNutrients(food, servingCount)
    const input: OfflineDietLogInput = {
      recordAt,
      mealType,
      servingCount,
      foodServerId: food.serverId,
      foodClientUuid: food.serverId == null ? food.clientUuid : null,
      snapshotFoodName: food.name,
      snapshotBrand: food.brand,
      snapshotUnit: food.servingUnit,
      ...nutrients,
    }
    await createDraft(input)
    await refreshDrafts()
  }

  const updateOffline: UseDietLogSyncReturn['updateOffline'] = async (clientUuid, params) => {
    await updateDraft(clientUuid, params)
    await refreshDrafts()
  }

  const deleteOffline = async (clientUuid: string): Promise<void> => {
    await deleteDraft(clientUuid)
    await refreshDrafts()
  }

  const syncNow = async (): Promise<void> => {
    if (isSyncing.value) return
    if (!shouldUseOnlinePath.value) return

    isSyncing.value = true
    try {
      // 伺服器永遠權威：本機異動先推上去，才把伺服器（含其他裝置）的異動拉下來，避免拉下來的舊資料
      // 蓋掉剛推上去、鏡像裡還沒反映的內容。離線就別白費一次注定失敗的 pull。
      let networkDown = false
      try {
        networkDown = (await pushAllPendingDietLogs()).networkDown
      } catch (error) {
        showComposableApiErrorToast(error, '同步失敗，請稍後再試')
      }
      if (networkDown) serverAvailabilityStore.markServerUnavailable()
      if (!networkDown) {
        try {
          await syncFromServer()
        } catch (error) {
          if (!isServerUnreachable(error)) {
            showComposableApiErrorToast(error, '同步失敗，請稍後再試')
          } else {
            serverAvailabilityStore.markServerUnavailable()
          }
        }
      }
      await refreshDrafts()
    } finally {
      isSyncing.value = false
    }
  }

  const retryBlocked = async (clientUuid: string): Promise<void> => {
    const draft = drafts.value.find((d) => d.clientUuid === clientUuid)
    if (!draft) return
    await setDraftStatus(clientUuid, draft.serverId == null ? 'pending_create' : 'pending_update')
    await refreshDrafts()
    await syncNow()
  }

  // 背景自動同步（App 啟動／斷線恢復時的 push + 有更新才 pull）統一由 syncOrchestrator.ts 負責，
  // 不在這裡的 mount／shouldUseOnlinePath 變動時重複觸發；syncNow() 保留給手動「立即同步」按鈕呼叫。
  onMounted(() => {
    void refreshDrafts()
  })

  return {
    isOnline,
    isSyncEnabled,
    shouldUseOnlinePath,
    isSyncing,
    drafts,
    pendingCount,
    refreshDrafts,
    createOffline,
    updateOffline,
    deleteOffline,
    syncNow,
    retryBlocked,
  }
}
