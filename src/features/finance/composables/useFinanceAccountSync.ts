/**
 * Account 的背景同步骨架，比照 `useBodyMetricSync.ts`——但 Finance 的線上路徑判斷要多看一層
 * FINANCE 模組權限（路由層仍掛 `requiredModule`，但 PWA standalone 裝置在無權限時被
 * `allowPwaLocalOnlyFallback` 放行走 Local-Only，見 routes.ts），所以直接複用
 * `useFinanceAccessMode()`（`!isLocalOnly` 已經同時代表「有權限」且「同步開關開啟」），
 * 不是像其他模組一樣單看 `syncSettingsStore.isSyncEnabled()`。
 *
 * 建立/編輯的本機草稿寫入仍由 `useFinanceAccounts.ts` 直接呼叫 `accountRepository.ts`
 * （Finance 既有架構本來就沒有透過這層 sync composable 中轉），這裡只負責 push/pull 與手動
 * 「立即同步」按鈕、`syncOrchestrator.ts` 要用的介面。
 */
import { useMirrorSyncLocalOnly, type UseMirrorSyncLocalOnlyReturn } from './useMirrorSyncLocalOnly'
import { listPending, setStatus } from '../offline/accountRepository'
import { pushAllPendingFinance } from '../offline/pushQueue'
import { syncFromServer } from '../offline/pullSync'
import type { FinanceAccountMirrorRecord } from '../offline/types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export type UseFinanceAccountSyncReturn = UseMirrorSyncLocalOnlyReturn<FinanceAccountMirrorRecord>

export function useFinanceAccountSync(): UseFinanceAccountSyncReturn {
  const accessMode = useFinanceAccessMode()

  return useMirrorSyncLocalOnly({
    listPending,
    setStatus,
    // 推整個 finance：分類刪除、帳戶封存要排在其他子項目之後才送得出去，見 pushAllPendingFinance
    pushAllPending: pushAllPendingFinance,
    syncFromServer,
    isLocalOnly: accessMode.isLocalOnly,
  })
}
