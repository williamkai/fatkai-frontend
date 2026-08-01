import type { ComputedRef, Ref } from 'vue'

import { useOnlineStatus } from '@/core/offline/useOnlineStatus'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { SystemModuleCode } from '@/core/types'
import type { FoodCatalogMirrorRecord } from '@/features/food-library/offline/types'
import { resolveFoodServerId } from '@/features/food-library/offline/pushQueue'
import { dietLogAPI } from '../api'
import { calculateOfflineDietNutrients } from '../offline/nutritionCalculator'
import {
  createDraft,
  deleteDraft,
  listPending,
  markSynced,
  removeRecord,
  setDraftStatus,
  updateDraft,
} from '../offline/mirrorRepository'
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

const PENDING_STATUSES = new Set<DietLogMirrorRecord['syncStatus']>([
  'pending_create',
  'pending_update',
  'pending_delete',
])

type PushOutcome = 'ok' | 'skip' | 'network-down'

export function useDietLogSync(): UseDietLogSyncReturn {
  const { isOnline } = useOnlineStatus()
  const isSyncing = ref(false)
  const drafts = ref<DietLogMirrorRecord[]>([])
  const pendingCount = computed(() => drafts.value.length)

  const syncSettingsStore = useSyncSettingsStore()
  const isSyncEnabled = computed(() => syncSettingsStore.isSyncEnabled(SystemModuleCode.DIET_LOG))
  const shouldUseOnlinePath = computed(() => isOnline.value && isSyncEnabled.value)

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

  /** 案例 A：draft.foodServerId 已經有值，直接用；案例 B：draft.foodClientUuid 指向尚未推送的自訂食物，
   *  必要時先推送那筆食物取得 id，兩階段同步不能顛倒順序（見 offline/types.ts 的說明）。 */
  async function resolveFoodItemId(draft: DietLogMirrorRecord): Promise<number | null> {
    if (draft.foodServerId != null) return draft.foodServerId
    if (draft.foodClientUuid == null) return null
    return resolveFoodServerId(draft.foodClientUuid)
  }

  async function pushDraft(draft: DietLogMirrorRecord): Promise<PushOutcome> {
    try {
      if (draft.syncStatus === 'pending_create') {
        const foodItemId = await resolveFoodItemId(draft)
        if (foodItemId == null) return 'skip'

        const res = await dietLogAPI.create({
          food_item_id: foodItemId,
          serving_count: draft.servingCount,
          meal_type: draft.mealType,
          record_at: draft.recordAt,
          client_uuid: draft.clientUuid,
        })
        if (!res.result || !res.data) {
          ElMessage.error(res.message || '同步新增失敗，請稍後再試')
          return 'skip'
        }
        await markSynced(draft.clientUuid, {
          serverId: res.data.id,
          foodServerId: res.data.food_item_id,
          snapshotFoodName: res.data.snapshot_food_name,
          snapshotBrand: res.data.snapshot_brand,
          snapshotUnit: res.data.snapshot_unit,
          loggedCalories: res.data.logged_calories,
          loggedProtein: res.data.logged_protein,
          loggedFat: res.data.logged_fat,
          loggedCarbs: res.data.logged_carbs,
          loggedSodium: res.data.logged_sodium,
        })
        return 'ok'
      }

      if (draft.syncStatus === 'pending_update') {
        if (draft.serverId == null) return 'skip'
        const res = await dietLogAPI.update(draft.serverId, {
          serving_count: draft.servingCount,
          meal_type: draft.mealType,
          record_at: draft.recordAt,
        })
        if (!res.result || !res.data) {
          ElMessage.error(res.message || '同步更新失敗，請稍後再試')
          return 'skip'
        }
        await markSynced(draft.clientUuid, {
          serverId: res.data.id,
          foodServerId: res.data.food_item_id,
          snapshotFoodName: res.data.snapshot_food_name,
          snapshotBrand: res.data.snapshot_brand,
          snapshotUnit: res.data.snapshot_unit,
          loggedCalories: res.data.logged_calories,
          loggedProtein: res.data.logged_protein,
          loggedFat: res.data.logged_fat,
          loggedCarbs: res.data.logged_carbs,
          loggedSodium: res.data.logged_sodium,
        })
        return 'ok'
      }

      if (draft.syncStatus === 'pending_delete') {
        if (draft.serverId == null) {
          await removeRecord(draft.clientUuid)
          return 'ok'
        }
        await dietLogAPI.delete(draft.serverId)
        await removeRecord(draft.clientUuid)
        return 'ok'
      }

      return 'skip'
    } catch (error) {
      if (
        error instanceof AppError &&
        error.status === 404 &&
        (draft.syncStatus === 'pending_update' || draft.syncStatus === 'pending_delete')
      ) {
        await removeRecord(draft.clientUuid)
        return 'ok'
      }
      if (error instanceof AppError && error.status === 0) {
        return 'network-down'
      }
      if (error instanceof AppError && error.status === 403) {
        await setDraftStatus(draft.clientUuid, 'blocked')
        return 'skip'
      }
      showComposableApiErrorToast(error, '同步失敗，請稍後再試')
      return 'skip'
    }
  }

  const syncNow = async (): Promise<void> => {
    if (isSyncing.value) return
    if (!shouldUseOnlinePath.value) return

    isSyncing.value = true
    try {
      await refreshDrafts()
      const queue = drafts.value.filter((draft) => PENDING_STATUSES.has(draft.syncStatus))
      let networkDown = false
      for (const draft of queue) {
        const outcome = await pushDraft(draft)
        if (outcome === 'network-down') {
          networkDown = true
          break
        }
      }

      if (!networkDown) {
        try {
          await syncFromServer()
        } catch (error) {
          if (!(error instanceof AppError) || error.status !== 0) {
            showComposableApiErrorToast(error, '同步失敗，請稍後再試')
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

  onMounted(() => {
    void refreshDrafts().then(() => {
      if (shouldUseOnlinePath.value) void syncNow()
    })
  })

  watch(shouldUseOnlinePath, (canSync) => {
    if (canSync) void syncNow()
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
