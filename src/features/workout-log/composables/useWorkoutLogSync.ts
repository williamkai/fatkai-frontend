import type { ComputedRef, Ref } from 'vue'

import { useOnlineStatus } from '@/core/offline/useOnlineStatus'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { SystemModuleCode } from '@/core/types'
import { resolveExerciseServerId } from '@/features/exercise-library/offline/pushQueue'
import { workoutLogAPI } from '../api'
import type { CreateWorkoutSetData } from '../types'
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
import type { OfflineWorkoutSessionInput, WorkoutSessionMirrorRecord } from '../offline/types'

export interface UseWorkoutLogSyncReturn {
  isOnline: Ref<boolean>
  isSyncEnabled: ComputedRef<boolean>
  shouldUseOnlinePath: ComputedRef<boolean>
  isSyncing: Ref<boolean>
  drafts: Ref<WorkoutSessionMirrorRecord[]>
  pendingCount: ComputedRef<number>
  refreshDrafts: () => Promise<void>
  createOffline: (input: OfflineWorkoutSessionInput) => Promise<void>
  updateOffline: (clientUuid: string, input: OfflineWorkoutSessionInput) => Promise<void>
  deleteOffline: (clientUuid: string) => Promise<void>
  syncNow: () => Promise<void>
  retryBlocked: (clientUuid: string) => Promise<void>
}

const PENDING_STATUSES = new Set<WorkoutSessionMirrorRecord['syncStatus']>([
  'pending_create',
  'pending_update',
  'pending_delete',
])

type PushOutcome = 'ok' | 'skip' | 'network-down'

export function useWorkoutLogSync(): UseWorkoutLogSyncReturn {
  const { isOnline } = useOnlineStatus()
  const isSyncing = ref(false)
  const drafts = ref<WorkoutSessionMirrorRecord[]>([])
  const pendingCount = computed(() => drafts.value.length)

  const syncSettingsStore = useSyncSettingsStore()
  const isSyncEnabled = computed(() =>
    syncSettingsStore.isSyncEnabled(SystemModuleCode.WORKOUT_LOG),
  )
  const shouldUseOnlinePath = computed(() => isOnline.value && isSyncEnabled.value)

  const refreshDrafts = async (): Promise<void> => {
    drafts.value = await listPending()
  }

  const createOffline = async (input: OfflineWorkoutSessionInput): Promise<void> => {
    await createDraft(input)
    await refreshDrafts()
  }

  const updateOffline = async (
    clientUuid: string,
    input: OfflineWorkoutSessionInput,
  ): Promise<void> => {
    await updateDraft(clientUuid, input)
    await refreshDrafts()
  }

  const deleteOffline = async (clientUuid: string): Promise<void> => {
    await deleteDraft(clientUuid)
    await refreshDrafts()
  }

  /** 案例 A/B 跟 DietLog 的食物引用是同一套設計，只是換成動作；見 offline/types.ts 的說明。
   *  任何一組解析失敗就整包放棄這次 push（session+sets 是不可切分單位），留給下次 syncNow 重試。 */
  async function resolveSets(
    draft: WorkoutSessionMirrorRecord,
  ): Promise<CreateWorkoutSetData[] | null> {
    const resolved: CreateWorkoutSetData[] = []
    for (const set of draft.sets) {
      const exerciseId =
        set.exerciseServerId ??
        (set.exerciseClientUuid ? await resolveExerciseServerId(set.exerciseClientUuid) : null)
      if (exerciseId == null) return null
      resolved.push({
        exercise_id: exerciseId,
        weight: set.weight,
        reps: set.reps,
        rpe: set.rpe,
        rest_seconds: set.restSeconds,
      })
    }
    return resolved
  }

  async function pushDraft(draft: WorkoutSessionMirrorRecord): Promise<PushOutcome> {
    try {
      if (draft.syncStatus === 'pending_create') {
        const sets = await resolveSets(draft)
        if (sets == null) return 'skip'

        const res = await workoutLogAPI.create({
          title: draft.title,
          note: draft.note,
          start_time: draft.startTime,
          end_time: draft.endTime,
          sets,
          client_uuid: draft.clientUuid,
        })
        if (!res.result || !res.data) {
          ElMessage.error(res.message || '同步新增失敗，請稍後再試')
          return 'skip'
        }
        await markSynced(draft.clientUuid, toMarkSyncedInput(res.data.id, res.data))
        return 'ok'
      }

      if (draft.syncStatus === 'pending_update') {
        if (draft.serverId == null) return 'skip'
        const sets = await resolveSets(draft)
        if (sets == null) return 'skip'

        const res = await workoutLogAPI.update(draft.serverId, {
          title: draft.title,
          note: draft.note,
          start_time: draft.startTime,
          end_time: draft.endTime,
          sets,
        })
        if (!res.result || !res.data) {
          ElMessage.error(res.message || '同步更新失敗，請稍後再試')
          return 'skip'
        }
        await markSynced(draft.clientUuid, toMarkSyncedInput(res.data.id, res.data))
        return 'ok'
      }

      if (draft.syncStatus === 'pending_delete') {
        if (draft.serverId == null) {
          await removeRecord(draft.clientUuid)
          return 'ok'
        }
        await workoutLogAPI.delete(draft.serverId)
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

function toMarkSyncedInput(
  serverId: number,
  data: {
    title: string | null
    note: string | null
    start_time: string
    end_time: string | null
    sets: Array<{
      exercise_id: number
      exercise_name: string | null
      exercise_part: string | null
      weight: number
      reps: number
      rpe: number | null
      rest_seconds: number | null
    }>
  },
): { serverId: number } & OfflineWorkoutSessionInput {
  return {
    serverId,
    title: data.title,
    note: data.note,
    startTime: data.start_time,
    endTime: data.end_time,
    sets: data.sets.map((set) => ({
      exerciseServerId: set.exercise_id,
      exerciseClientUuid: null,
      exerciseName: set.exercise_name,
      exercisePart: set.exercise_part,
      weight: set.weight,
      reps: set.reps,
      rpe: set.rpe,
      restSeconds: set.rest_seconds,
    })),
  }
}
