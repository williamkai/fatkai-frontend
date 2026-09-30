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
import { pushAllPendingWorkoutLogs } from '../offline/pushQueue'
import { syncFromServer } from '../offline/pullSync'
import type { OfflineWorkoutSessionInput, WorkoutSessionMirrorRecord } from '../offline/types'

export interface UseWorkoutLogSyncReturn extends UseMirrorSyncPwaGatedReturn<WorkoutSessionMirrorRecord> {
  createOffline: (input: OfflineWorkoutSessionInput, clientUuid?: string) => Promise<void>
  updateOffline: (clientUuid: string, input: OfflineWorkoutSessionInput) => Promise<void>
  deleteOffline: (clientUuid: string) => Promise<void>
}

export function useWorkoutLogSync(): UseWorkoutLogSyncReturn {
  const base = useMirrorSyncPwaGated({
    module: SystemModuleCode.WORKOUT_LOG,
    listPending,
    setStatus: setDraftStatus,
    pushAllPending: pushAllPendingWorkoutLogs,
    syncFromServer,
  })

  const createOffline = async (
    input: OfflineWorkoutSessionInput,
    clientUuid?: string,
  ): Promise<void> => {
    await createDraft(input, clientUuid)
    // 草稿已寫入；refresh 只是更新「待同步 N 筆」badge，失敗不能讓建立整體 reject（否則重送會再建一筆）
    try {
      await base.refreshDrafts()
    } catch {
      /* badge 下次 refresh 會補上 */
    }
  }

  const updateOffline = async (
    clientUuid: string,
    input: OfflineWorkoutSessionInput,
  ): Promise<void> => {
    await updateDraft(clientUuid, input)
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
