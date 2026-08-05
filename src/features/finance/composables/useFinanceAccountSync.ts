/**
 * Account 的背景同步骨架，比照 `useBodyMetricSync.ts`——但 Finance 的線上路徑判斷要多看一層
 * FINANCE 模組權限（Finance 路由刻意不掛 requiredModule，見 routes.ts），所以直接複用
 * `useFinanceAccessMode()`（`!isLocalOnly` 已經同時代表「有權限」且「同步開關開啟」），
 * 不是像其他模組一樣單看 `syncSettingsStore.isSyncEnabled()`。
 *
 * 建立/編輯的本機草稿寫入仍由 `useFinanceAccounts.ts` 直接呼叫 `accountRepository.ts`
 * （Finance 既有架構本來就沒有透過這層 sync composable 中轉），這裡只負責 push/pull 與手動
 * 「立即同步」按鈕、`syncOrchestrator.ts` 要用的介面。
 */
import type { ComputedRef, Ref } from 'vue'

import { useOnlineStatus } from '@/core/offline/useOnlineStatus'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { listPending, setStatus } from '../offline/accountRepository'
import { pushAllPendingAccounts } from '../offline/pushQueue'
import { syncFromServer } from '../offline/pullSync'
import type { FinanceAccountMirrorRecord } from '../offline/types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export interface UseFinanceAccountSyncReturn {
  /** 瀏覽器實際連線狀態（單純 navigator.onLine），僅供 UI 顯示原因用 */
  isOnline: Ref<boolean>
  /** 是否真的可以走線上路徑：有 FINANCE 權限、同步開關開啟，且連線正常 */
  shouldUseOnlinePath: ComputedRef<boolean>
  isSyncing: Ref<boolean>
  /** 目前非 synced 狀態的鏡像列（pending_create/update、blocked），供「待同步 N 筆」badge 用 */
  drafts: Ref<FinanceAccountMirrorRecord[]>
  pendingCount: ComputedRef<number>
  refreshDrafts: () => Promise<void>
  syncNow: () => Promise<void>
  retryBlocked: (clientUuid: string) => Promise<void>
}

export function useFinanceAccountSync(): UseFinanceAccountSyncReturn {
  const { isOnline } = useOnlineStatus()
  const accessMode = useFinanceAccessMode()
  const isSyncing = ref(false)
  const drafts = ref<FinanceAccountMirrorRecord[]>([])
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
      // 伺服器永遠權威：本機異動先推上去，才把伺服器（含其他裝置）的異動拉下來，避免拉下來的舊資料
      // 蓋掉剛推上去、鏡像裡還沒反映的內容。離線就別白費一次注定失敗的 pull。
      let networkDown = false
      try {
        networkDown = (await pushAllPendingAccounts()).networkDown
      } catch (error) {
        showComposableApiErrorToast(error, '同步失敗，請稍後再試')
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
    await setStatus(clientUuid, draft.serverId == null ? 'pending_create' : 'pending_update')
    await refreshDrafts()
    await syncNow()
  }

  // 背景自動同步（App 啟動／斷線恢復時的 push + 有更新才 pull）統一由 syncOrchestrator.ts 負責，
  // 不在這裡的 mount 時重複觸發；syncNow() 保留給手動「立即同步」按鈕呼叫。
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
