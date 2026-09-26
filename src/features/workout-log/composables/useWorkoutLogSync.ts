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
  createOffline: (input: OfflineWorkoutSessionInput) => Promise<void>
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

  const createOffline = async (input: OfflineWorkoutSessionInput): Promise<void> => {
    await createDraft(input)
    await base.refreshDrafts()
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
