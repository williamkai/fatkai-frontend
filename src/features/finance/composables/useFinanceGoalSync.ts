/**
 * Goal 的背景同步骨架，比照 `useFinanceBudgetSync.ts`。
 */
import type { ComputedRef, Ref } from 'vue'

import { useOnlineStatus } from '@/core/offline/useOnlineStatus'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { listPending, setStatus } from '../offline/goalRepository'
import { pushAllPendingGoals } from '../offline/pushQueue'
import { syncGoalFromServer } from '../offline/pullSync'
import type { FinanceGoalMirrorRecord } from '../offline/types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export interface UseFinanceGoalSyncReturn {
  isOnline: Ref<boolean>
  shouldUseOnlinePath: ComputedRef<boolean>
  isSyncing: Ref<boolean>
  drafts: Ref<FinanceGoalMirrorRecord[]>
  pendingCount: ComputedRef<number>
  refreshDrafts: () => Promise<void>
  syncNow: () => Promise<void>
  retryBlocked: (clientUuid: string) => Promise<void>
}

export function useFinanceGoalSync(): UseFinanceGoalSyncReturn {
  const { isOnline } = useOnlineStatus()
  const accessMode = useFinanceAccessMode()
  const isSyncing = ref(false)
  const drafts = ref<FinanceGoalMirrorRecord[]>([])
  const pendingCount = computed(() => drafts.value.length)

  const shouldUseOnlinePath = computed(() => isOnline.value && !accessMode.isLocalOnly.value)

  const refreshDrafts = async (): Promise<void> => {
    drafts.value = await listPending()
  }

  const syncNow = async (): Promise<void> => {
    if (isSyncing.value) return
    if (!shouldUseOnlinePath.value) return

    isSyncing.value = true
    try {
      let networkDown = false
      try {
        networkDown = (await pushAllPendingGoals()).networkDown
      } catch (error) {
        showComposableApiErrorToast(error, '同步失敗，請稍後再試')
      }
      if (!networkDown) {
        try {
          await syncGoalFromServer()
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
    await setStatus(clientUuid, draft.serverId == null ? 'pending_create' : 'pending_update')
    await refreshDrafts()
    await syncNow()
  }

  onMounted(() => {
    void refreshDrafts()
  })

  return {
    isOnline,
    shouldUseOnlinePath,
    isSyncing,
    drafts,
    pendingCount,
    refreshDrafts,
    syncNow,
    retryBlocked,
  }
}
