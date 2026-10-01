import {
  useMirrorSyncPwaGated,
  type UseMirrorSyncPwaGatedReturn,
} from '@/offline/mirror/useMirrorSyncPwaGated'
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

export interface UseDietLogSyncReturn extends UseMirrorSyncPwaGatedReturn<DietLogMirrorRecord> {
  /** `food` 是使用者離線挑選或手打的本地食物紀錄（案例 A：已有 serverId；案例 B：尚未推送） */
  createOffline: (params: {
    recordAt: string
    mealType: MealType
    servingCount: number
    food: FoodCatalogMirrorRecord
    /** 指定時草稿沿用此 UUID（同一筆紀錄重送不會產生第二筆草稿） */
    clientUuid?: string
  }) => Promise<string>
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
}

export function useDietLogSync(): UseDietLogSyncReturn {
  const base = useMirrorSyncPwaGated({
    module: SystemModuleCode.DIET_LOG,
    listPending,
    setStatus: setDraftStatus,
    pushAllPending: pushAllPendingDietLogs,
    syncFromServer,
  })

  const createOffline: UseDietLogSyncReturn['createOffline'] = async ({
    recordAt,
    mealType,
    servingCount,
    food,
    clientUuid,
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
    const draft = await createDraft(input, clientUuid)
    try {
      await base.refreshDrafts()
    } catch (error) {
      // 草稿已寫入本機：待同步清單刷新失敗不能讓呼叫端拿不到 UUID，否則批次 rollback 漏掉這筆孤兒草稿（L-088）
      console.warn('[useDietLogSync] 草稿已儲存，但待同步清單刷新失敗', error)
    }
    return draft.clientUuid
  }

  const updateOffline: UseDietLogSyncReturn['updateOffline'] = async (clientUuid, params) => {
    await updateDraft(clientUuid, params)
    await base.refreshDrafts()
  }

  const deleteOffline = async (clientUuid: string): Promise<void> => {
    await deleteDraft(clientUuid)
    await base.refreshDrafts()
  }

  return {
    ...base,
    createOffline,
    updateOffline,
    deleteOffline,
  }
}
