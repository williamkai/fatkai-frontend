import type { ComputedRef, Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { pushAllPendingFinance } from '../offline/pushQueue'

export interface FinanceManualSyncEntry {
  isOnline: Readonly<Ref<boolean>>
  isSyncing: Readonly<Ref<boolean>>
  refreshDrafts: () => Promise<void>
  syncFromServerOnly: () => Promise<void>
}

export interface UseFinanceManualSyncReturn {
  isSyncing: ComputedRef<boolean>
  syncNow: () => Promise<void>
}

export function useFinanceManualSync(
  entries: readonly FinanceManualSyncEntry[],
  canSync: Readonly<Ref<boolean>>,
): UseFinanceManualSyncReturn {
  const isManualSyncing = ref(false)
  const isSyncing = computed(
    () => isManualSyncing.value || entries.some((entry) => entry.isSyncing.value),
  )

  const syncNow = async (): Promise<void> => {
    if (
      entries.length === 0 ||
      isSyncing.value ||
      !canSync.value ||
      entries.some((entry) => !entry.isOnline.value)
    ) {
      return
    }

    isManualSyncing.value = true
    try {
      let networkDown = false
      try {
        const pushResult = await pushAllPendingFinance()
        networkDown = pushResult.networkDown
        if (pushResult.notice) ElMessage.warning(pushResult.notice)
      } catch (error) {
        showComposableApiErrorToast(error, '同步失敗，請稍後再試')
      }

      if (networkDown) {
        await Promise.all(entries.map((entry) => entry.refreshDrafts()))
        return
      }

      for (const entry of entries) {
        await entry.syncFromServerOnly()
      }
    } finally {
      isManualSyncing.value = false
    }
  }

  return { isSyncing, syncNow }
}
