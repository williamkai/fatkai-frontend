import type { ComputedRef, Ref } from 'vue'

import type { ProfileSnapshotRecord } from '@/core/offline/db'
import { readProfileSnapshot } from '@/core/offline/profileSnapshotCache'
import { useOnlineStatus } from '@/core/offline/useOnlineStatus'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { SystemModuleCode } from '@/core/types'
import { bodyMetricAPI } from '../api'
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
import type { BodyMetricMirrorRecord, OfflineBodyMetricInput } from '../offline/types'

export interface UseBodyMetricSyncReturn {
  /** 瀏覽器實際連線狀態（單純 navigator.onLine），僅供 UI 顯示原因用 */
  isOnline: Ref<boolean>
  /** 使用者是否開啟這個模組的同步開關（純本機偏好） */
  isSyncEnabled: ComputedRef<boolean>
  /** 是否真的可以走線上路徑：連線正常「且」開關開啟。建立/編輯/刪除的路徑分流一律以此為準 */
  shouldUseOnlinePath: ComputedRef<boolean>
  isSyncing: Ref<boolean>
  /** 目前非 synced 狀態的鏡像列（pending_create/update/delete、conflict、blocked），供「待同步 N 筆」badge 與 retryBlocked 查找 */
  drafts: Ref<BodyMetricMirrorRecord[]>
  pendingCount: ComputedRef<number>
  /** mount 時載入一次的 profile 快照（gender/birthday/goalType/calorieOffset），供離線表單即時預覽使用 */
  profileSnapshot: Ref<ProfileSnapshotRecord | null>
  refreshDrafts: () => Promise<void>
  createOffline: (input: OfflineBodyMetricInput) => Promise<void>
  updateOffline: (clientUuid: string, input: OfflineBodyMetricInput) => Promise<void>
  deleteOffline: (clientUuid: string) => Promise<void>
  syncNow: () => Promise<void>
  retryBlocked: (clientUuid: string) => Promise<void>
}

const PENDING_STATUSES = new Set<BodyMetricMirrorRecord['syncStatus']>([
  'pending_create',
  'pending_update',
  'pending_delete',
])

type PushOutcome = 'ok' | 'skip' | 'network-down'

export function useBodyMetricSync(): UseBodyMetricSyncReturn {
  const { isOnline } = useOnlineStatus()
  const isSyncing = ref(false)
  const drafts = ref<BodyMetricMirrorRecord[]>([])
  const pendingCount = computed(() => drafts.value.length)
  const profileSnapshot = ref<ProfileSnapshotRecord | null>(null)

  const authStore = useAuthStore()
  const syncSettingsStore = useSyncSettingsStore()
  const isSyncEnabled = computed(() =>
    syncSettingsStore.isSyncEnabled(SystemModuleCode.BODY_METRIC),
  )
  const shouldUseOnlinePath = computed(() => isOnline.value && isSyncEnabled.value)

  const refreshDrafts = async (): Promise<void> => {
    drafts.value = await listPending()
  }

  const refreshProfileSnapshot = async (): Promise<void> => {
    const userUuid = authStore.user?.user_uuid
    profileSnapshot.value = userUuid ? await readProfileSnapshot(userUuid) : null
  }

  const createOffline = async (input: OfflineBodyMetricInput): Promise<void> => {
    await createDraft(input, profileSnapshot.value)
    await refreshDrafts()
  }

  const updateOffline = async (
    clientUuid: string,
    input: OfflineBodyMetricInput,
  ): Promise<void> => {
    await updateDraft(clientUuid, input, profileSnapshot.value)
    await refreshDrafts()
  }

  const deleteOffline = async (clientUuid: string): Promise<void> => {
    await deleteDraft(clientUuid)
    await refreshDrafts()
  }

  async function pushDraft(draft: BodyMetricMirrorRecord): Promise<PushOutcome> {
    try {
      if (draft.syncStatus === 'pending_create') {
        const res = await bodyMetricAPI.create({
          record_date: draft.recordDate,
          weight: draft.weight,
          height: draft.height,
          body_fat: draft.bodyFat,
          activity_level: draft.activityLevel ?? undefined,
          client_uuid: draft.clientUuid,
        })
        if (!res.result || !res.data) {
          ElMessage.error(res.message || '同步新增失敗，請稍後再試')
          return 'skip'
        }
        await markSynced(draft.clientUuid, {
          serverId: res.data.id,
          bmr: res.data.bmr,
          tdee: res.data.tdee,
          targetCalories: res.data.target_calories,
          goalType: res.data.goal_type,
          calorieOffset: res.data.calorie_offset,
        })
        return 'ok'
      }

      if (draft.syncStatus === 'pending_update') {
        if (draft.serverId == null) return 'skip'
        const res = await bodyMetricAPI.update(draft.serverId, {
          weight: draft.weight,
          height: draft.height,
          body_fat: draft.bodyFat,
          activity_level: draft.activityLevel ?? undefined,
        })
        if (!res.result || !res.data) {
          ElMessage.error(res.message || '同步更新失敗，請稍後再試')
          return 'skip'
        }
        await markSynced(draft.clientUuid, {
          serverId: res.data.id,
          bmr: res.data.bmr,
          tdee: res.data.tdee,
          targetCalories: res.data.target_calories,
          goalType: res.data.goal_type,
          calorieOffset: res.data.calorie_offset,
        })
        return 'ok'
      }

      if (draft.syncStatus === 'pending_delete') {
        if (draft.serverId == null) {
          await removeRecord(draft.clientUuid)
          return 'ok'
        }
        await bodyMetricAPI.delete(draft.serverId)
        await removeRecord(draft.clientUuid)
        return 'ok'
      }

      return 'skip'
    } catch (error) {
      // pending_update/pending_delete 打到已被別的裝置刪除的紀錄：視為成功，不當錯誤處理
      if (
        error instanceof AppError &&
        error.status === 404 &&
        (draft.syncStatus === 'pending_update' || draft.syncStatus === 'pending_delete')
      ) {
        await removeRecord(draft.clientUuid)
        return 'ok'
      }
      if (error instanceof AppError && error.status === 0) {
        // 離線／連不上：handleError 已經跳過「無法連線到伺服器」提示，這裡不再重複跳訊息
        return 'network-down'
      }
      if (error instanceof AppError && error.status === 409) {
        await setDraftStatus(draft.clientUuid, 'conflict')
        return 'skip'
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

      // 伺服器永遠權威：本機異動先推上去，才把伺服器（含其他裝置）的異動拉下來，避免拉下來的舊資料
      // 蓋掉剛推上去、鏡像裡還沒反映的內容。離線就別白費一次注定失敗的 pull。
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
    void refreshProfileSnapshot()
    void refreshDrafts().then(() => {
      if (shouldUseOnlinePath.value) void syncNow()
    })
  })

  // 恢復連線，或重新打開這個模組的同步開關，都應該立刻嘗試把佇列清掉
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
    profileSnapshot,
    refreshDrafts,
    createOffline,
    updateOffline,
    deleteOffline,
    syncNow,
    retryBlocked,
  }
}
