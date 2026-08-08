import type { ComputedRef, Ref } from 'vue'

import type { ProfileSnapshotRecord } from '@/core/offline/db'
import { readProfileSnapshot } from '@/core/offline/profileSnapshotCache'
import { useIsPwaStandalone } from '@/core/offline/useIsPwaStandalone'
import { useOnlineStatus } from '@/core/offline/useOnlineStatus'
import { isServerUnreachable } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { SystemModuleCode } from '@/core/types'
import {
  createDraft,
  deleteDraft,
  listPending,
  setDraftStatus,
  updateDraft,
} from '../offline/mirrorRepository'
import { pushAllPendingBodyMetric } from '../offline/pushQueue'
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

export function useBodyMetricSync(): UseBodyMetricSyncReturn {
  const { isOnline } = useOnlineStatus()
  const { isPwaStandalone } = useIsPwaStandalone()
  const isSyncing = ref(false)
  const drafts = ref<BodyMetricMirrorRecord[]>([])
  const pendingCount = computed(() => drafts.value.length)
  const profileSnapshot = ref<ProfileSnapshotRecord | null>(null)

  const authStore = useAuthStore()
  const syncSettingsStore = useSyncSettingsStore()
  const serverAvailabilityStore = useServerAvailabilityStore()
  const isSyncEnabled = computed(() =>
    syncSettingsStore.isSyncEnabled(SystemModuleCode.BODY_METRIC),
  )
  // 非 PWA standalone（一般瀏覽器分頁）沒有正當理由持有本機資料，一律強制走線上路徑，不看同步開關；
  // 真的斷線時讓 API 呼叫本身失敗即可，不 fallback 寫本地（見 useBodyMetricPage.ts 的 mutationOptions）。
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

  const syncNow = async (): Promise<void> => {
    if (isSyncing.value) return
    if (!shouldUseOnlinePath.value) return

    isSyncing.value = true
    try {
      // 伺服器永遠權威：本機異動先推上去，才把伺服器（含其他裝置）的異動拉下來，避免拉下來的舊資料
      // 蓋掉剛推上去、鏡像裡還沒反映的內容。離線就別白費一次注定失敗的 pull。
      let networkDown = false
      try {
        networkDown = (await pushAllPendingBodyMetric()).networkDown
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
    void refreshProfileSnapshot()
    void refreshDrafts()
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
