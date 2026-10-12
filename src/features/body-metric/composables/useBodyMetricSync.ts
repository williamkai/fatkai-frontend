import type { Ref } from 'vue'

import type { ProfileSnapshotRecord } from '@/offline/storage/db'
import { readProfileSnapshot } from '@/offline/storage/profileSnapshotCache'
import {
  useMirrorSyncPwaGated,
  type UseMirrorSyncPwaGatedReturn,
} from '@/offline/mirror/useMirrorSyncPwaGated'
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

export interface UseBodyMetricSyncReturn extends UseMirrorSyncPwaGatedReturn<BodyMetricMirrorRecord> {
  /** mount 時載入一次的 profile 快照（gender/birthday/goalType/calorieOffset），供離線表單即時預覽使用 */
  profileSnapshot: Ref<ProfileSnapshotRecord | null>
  createOffline: (input: OfflineBodyMetricInput, clientUuid?: string) => Promise<void>
  /** 回傳本機鏡像是否有這筆並已更新；false 代表沒有寫入任何東西（呼叫端不可顯示已排隊） */
  updateOffline: (clientUuid: string, input: OfflineBodyMetricInput) => Promise<boolean>
  deleteOffline: (clientUuid: string) => Promise<boolean>
}

export function useBodyMetricSync(): UseBodyMetricSyncReturn {
  const base = useMirrorSyncPwaGated({
    module: SystemModuleCode.BODY_METRIC,
    listPending,
    setStatus: setDraftStatus,
    pushAllPending: pushAllPendingBodyMetric,
    syncFromServer,
  })

  const authStore = useAuthStore()
  const profileSnapshot = ref<ProfileSnapshotRecord | null>(null)

  const refreshProfileSnapshot = async (): Promise<void> => {
    const userUuid = authStore.user?.user_uuid
    profileSnapshot.value = userUuid ? await readProfileSnapshot(userUuid) : null
  }

  const createOffline = async (
    input: OfflineBodyMetricInput,
    clientUuid?: string,
  ): Promise<void> => {
    await createDraft(input, profileSnapshot.value, clientUuid)
    await base.refreshDrafts()
  }

  const updateOffline = async (
    clientUuid: string,
    input: OfflineBodyMetricInput,
  ): Promise<boolean> => {
    const updated = await updateDraft(clientUuid, input, profileSnapshot.value)
    await base.refreshDrafts()
    return updated !== null
  }

  const deleteOffline = async (clientUuid: string): Promise<boolean> => {
    const existed = await deleteDraft(clientUuid)
    await base.refreshDrafts()
    return existed
  }

  onMounted(() => {
    void refreshProfileSnapshot()
  })

  return {
    ...base,
    profileSnapshot,
    createOffline,
    updateOffline,
    deleteOffline,
  }
}
