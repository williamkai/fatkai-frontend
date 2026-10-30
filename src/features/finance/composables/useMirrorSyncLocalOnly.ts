/**
 * Finance 五個子資源（account/category/budget/goal/transaction）的 `useXxxSync.ts` composable
 * 共用骨架：斷線判斷只看 `useFinanceAccessMode().isLocalOnly`，伺服器不可達錯誤用
 * `isServerUnreachable()`，不含 createOffline/updateOffline/deleteOffline——這三個操作
 * Finance 既有架構本來就直接呼叫各自 repository，不經過這層 sync composable。
 *
 * 跟 `offline/mirror/useMirrorSyncPwaGated.ts` 是有意拆開的兩個 factory，不是同一個 `useMirrorSync(config)`：
 * 兩者的斷線判斷策略、回傳介面形狀都不同，硬塞一個 config 需要太多 optional 欄位。
 */
import { computed, onMounted, ref, type ComputedRef, type Ref } from 'vue'

import { isServerUnreachable } from '@/core/http/errors'
import type { MirrorSyncRecord } from '@/offline/mirror/useMirrorSyncPwaGated'
import { useOnlineStatus } from '@/core/device/useOnlineStatus'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

export type { MirrorSyncRecord }

export interface UseMirrorSyncLocalOnlyConfig<T extends MirrorSyncRecord, S extends string> {
  listPending: () => Promise<T[]>
  setStatus: (clientUuid: string, syncStatus: S) => Promise<void>
  pushAllPending: () => Promise<{ networkDown: boolean }>
  syncFromServer: () => Promise<void>
  /** `useFinanceAccessMode().isLocalOnly`——傳整個 ComputedRef，factory 內部才 `.value` 讀取，
   *  不能在呼叫端先拆包，否則 shouldUseOnlinePath 的響應性會斷掉。 */
  isLocalOnly: ComputedRef<boolean>
}

export interface UseMirrorSyncLocalOnlyReturn<T> {
  /** 瀏覽器實際連線狀態（單純 navigator.onLine），僅供 UI 顯示原因用 */
  isOnline: Ref<boolean>
  /** 是否真的可以走線上路徑：有模組權限、同步開關開啟，且連線正常 */
  shouldUseOnlinePath: ComputedRef<boolean>
  isSyncing: Ref<boolean>
  /** 目前非 synced 狀態的鏡像列（pending_create/update、blocked），供「待同步 N 筆」badge 用 */
  drafts: Ref<T[]>
  pendingCount: ComputedRef<number>
  refreshDrafts: () => Promise<void>
  syncNow: () => Promise<void>
  syncFromServerOnly: () => Promise<void>
  retryBlocked: (clientUuid: string) => Promise<void>
}

export function useMirrorSyncLocalOnly<T extends MirrorSyncRecord, S extends string>(
  config: UseMirrorSyncLocalOnlyConfig<T, S>,
): UseMirrorSyncLocalOnlyReturn<T> {
  const { isOnline } = useOnlineStatus()
  const isSyncing = ref(false)
  const drafts = ref<T[]>([]) as Ref<T[]>
  const pendingCount = computed(() => drafts.value.length)

  const shouldUseOnlinePath = computed(() => isOnline.value && !config.isLocalOnly.value)

  const refreshDrafts = async (): Promise<void> => {
    drafts.value = await config.listPending()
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
        networkDown = (await config.pushAllPending()).networkDown
      } catch (error) {
        showComposableApiErrorToast(error, '同步失敗，請稍後再試')
      }
      if (!networkDown) {
        try {
          await config.syncFromServer()
        } catch (error) {
          if (!isServerUnreachable(error)) {
            showComposableApiErrorToast(error, '同步失敗，請稍後再試')
          }
        }
      }
      await refreshDrafts()
    } finally {
      isSyncing.value = false
    }
  }

  const syncFromServerOnly = async (): Promise<void> => {
    if (isSyncing.value || !shouldUseOnlinePath.value) return

    isSyncing.value = true
    try {
      try {
        await config.syncFromServer()
      } catch (error) {
        if (!isServerUnreachable(error)) {
          showComposableApiErrorToast(error, '同步失敗，請稍後再試')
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
    // S 在這裡是泛型參數，TS 無法從字面量推導它一定包含這兩個 union member；每個呼叫端的具體
    // SyncStatus 型別實際上都包含 pending_create/pending_update（跟改動前各檔案手刻的邏輯相同）。
    // 從 pending_delete 被擋成 blocked 的草稿要還原成 pending_delete 重送刪除，不能轉成更新（known-design §31）
    const nextStatus = (
      draft.blockedFrom === 'pending_delete'
        ? 'pending_delete'
        : draft.serverId == null
          ? 'pending_create'
          : 'pending_update'
    ) as S
    await config.setStatus(clientUuid, nextStatus)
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
    syncFromServerOnly,
    retryBlocked,
  }
}
