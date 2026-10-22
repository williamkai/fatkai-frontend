/**
 * body-metric/diet-log/workout-log 這 3 份 `useXxxSync.ts` composable 共用的骨架：非 PWA
 * standalone 裝置一律強制走線上路徑（不看同步開關，斷線就讓 API 失敗顯示錯誤，不 fallback 寫
 * 本地）；PWA standalone 裝置看 `isOnline && isSyncEnabled && serverAvailabilityStore.isServerAvailable`，
 * 錯誤判斷用 `isServerUnreachable()`（涵蓋 502/503/504），偵測到連不上伺服器時呼叫
 * `markServerUnavailable()`。不含 createOffline/updateOffline/deleteOffline/profileSnapshot——
 * 這些內嵌各自模組的業務計算（BMR／營養素快照／sets 整包替換），由各 feature 的 composable
 * 在這個 factory 回傳值之上疊加。
 *
 * 跟 `features/finance/composables/useMirrorSyncLocalOnly.ts` 是有意拆開的兩個 factory，見該檔案開頭說明。
 */
import { computed, onMounted, ref, type ComputedRef, type Ref } from 'vue'

import { useIsPwaStandalone } from '@/core/device/useIsPwaStandalone'
import { useOnlineStatus } from '@/core/device/useOnlineStatus'
import { isServerUnreachable } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { getPushNotice } from './pushNotice'
import { useAuthStore } from '@/stores/auth'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { SystemModuleCode } from '@/core/types'

export interface MirrorSyncRecord {
  clientUuid: string
  serverId: number | null
  /** 被擋成 blocked 之前的操作意圖（目前只有刪除需要保留），見 createMirrorTableHelpers.setStatus */
  blockedFrom?: 'pending_delete'
}

export interface UseMirrorSyncPwaGatedConfig<T extends MirrorSyncRecord, S extends string> {
  /** 查 `syncSettingsStore.isSyncEnabled(module)` 用；務必跟呼叫端原本讀的模組一一對應 */
  module: SystemModuleCode
  listPending: () => Promise<T[]>
  setStatus: (clientUuid: string, syncStatus: S) => Promise<void>
  /** notice：推送被擋下等需要讓使用者知道的說明，手動同步時以 warning 提示（背景同步不提示） */
  pushAllPending: () => Promise<{ networkDown: boolean; notice?: string }>
  syncFromServer: () => Promise<void>
}

export interface UseMirrorSyncPwaGatedReturn<T> {
  /** 瀏覽器實際連線狀態（單純 navigator.onLine），僅供 UI 顯示原因用 */
  isOnline: Ref<boolean>
  /** 使用者是否開啟這個模組的同步開關（純本機偏好） */
  isSyncEnabled: ComputedRef<boolean>
  /** 是否真的可以走線上路徑：建立/編輯/刪除的路徑分流一律以此為準 */
  shouldUseOnlinePath: ComputedRef<boolean>
  isSyncing: Ref<boolean>
  /** 目前非 synced 狀態的鏡像列，供「待同步 N 筆」badge 與 retryBlocked 查找 */
  drafts: Ref<T[]>
  pendingCount: ComputedRef<number>
  refreshDrafts: () => Promise<void>
  syncNow: () => Promise<void>
  retryBlocked: (clientUuid: string) => Promise<void>
}

export function useMirrorSyncPwaGated<T extends MirrorSyncRecord, S extends string>(
  config: UseMirrorSyncPwaGatedConfig<T, S>,
): UseMirrorSyncPwaGatedReturn<T> {
  const { isOnline } = useOnlineStatus()
  const { isPwaStandalone } = useIsPwaStandalone()
  const isSyncing = ref(false)
  const drafts = ref<T[]>([]) as Ref<T[]>
  const pendingCount = computed(() => drafts.value.length)

  const authStore = useAuthStore()
  const syncSettingsStore = useSyncSettingsStore()
  const serverAvailabilityStore = useServerAvailabilityStore()
  const isSyncEnabled = computed(() => syncSettingsStore.isSyncEnabled(config.module))
  // 非 PWA standalone（一般瀏覽器分頁）沒有正當理由持有本機資料，一律強制走線上路徑，不看同步開關；
  // 真的斷線時讓 API 呼叫本身失敗即可，不 fallback 寫本地。
  // PWA standalone：連不上伺服器（見 stores/serverAvailability.ts）時後續新操作直接走本機草稿，
  // 不用每次都白等一次注定失敗的 API 逾時。
  const shouldUseOnlinePath = computed(() =>
    isPwaStandalone.value
      ? isOnline.value && isSyncEnabled.value && serverAvailabilityStore.isServerAvailable
      : true,
  )

  const refreshDrafts = async (): Promise<void> => {
    drafts.value = await config.listPending()
  }

  const syncNow = async (): Promise<void> => {
    if (isSyncing.value) return
    if (!shouldUseOnlinePath.value) return
    // 執行層權限閘門（M-029）：撤權後同步偏好仍可能是開啟，沒有模組權限時本機草稿保留、不送同步 API
    if (!authStore.hasModule(config.module)) return

    isSyncing.value = true
    try {
      // 伺服器永遠權威：本機異動先推上去，才把伺服器（含其他裝置）的異動拉下來，避免拉下來的舊資料
      // 蓋掉剛推上去、鏡像裡還沒反映的內容。離線就別白費一次注定失敗的 pull。
      let networkDown = false
      try {
        const pushResult = await config.pushAllPending()
        networkDown = pushResult.networkDown
        if (pushResult.notice) ElMessage.warning(pushResult.notice)
      } catch (error) {
        showComposableApiErrorToast(error, '同步失敗，請稍後再試')
        // push 中途出錯時，被擋下草稿的附註仍要讓使用者知道
        const notice = getPushNotice(error)
        if (notice) ElMessage.warning(notice)
      }
      if (networkDown) serverAvailabilityStore.markServerUnavailable()
      if (!networkDown) {
        try {
          await config.syncFromServer()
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
    // S 在這裡是泛型參數，TS 無法從字面量推導它一定包含這兩個 union member；每個呼叫端的具體
    // SyncStatus 型別實際上都包含 pending_create/pending_update（跟改動前各檔案手刻的邏輯相同）。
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

  // 背景自動同步（App 啟動／斷線恢復時的 push + 有更新才 pull）統一由 syncOrchestrator.ts 負責，
  // 不在這裡的 mount／shouldUseOnlinePath 變動時重複觸發；syncNow() 保留給手動「立即同步」按鈕呼叫。
  onMounted(() => {
    void refreshDrafts()
  })

  return {
    isOnline,
    isSyncEnabled,
    shouldUseOnlinePath,
    isSyncing,
    drafts,
    pendingCount,
    refreshDrafts,
    syncNow,
    retryBlocked,
  }
}
