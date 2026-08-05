/**
 * 廣義化自 Finance 的 `useFinanceAccessMode.ts`：「模組權限 ∩ 本機同步開關」三態判斷，
 * 供任何有本地優先讀寫的模組使用，不限 Finance。
 *
 * - `local_only_forced`：沒有這個模組的權限。資料只存本機 Dexie，完全不打後端 API。
 * - `local_only_by_choice`：有權限、且裝置是已安裝的 PWA standalone，使用者自己在
 *   `syncSettingsStore` 關閉該模組同步。
 * - `synced`：有權限且開啟同步，走既有的線上 API／pull sync 路徑。**一般瀏覽器分頁（非 PWA
 *   standalone）只要有模組權限就一律是這一態**，不看 `syncSettingsStore` 的開關——本機儲存
 *   （Dexie）只有已安裝 PWA 才有正當理由持有，一般分頁沒有這個裝置身分，讓它切成
 *   `local_only_by_choice` 只會讀到背景同步從未寫入過的空表（見 `syncOrchestrator.ts` 的
 *   `requiresPwaStandalone`），或是讓既有伺服器資料在畫面上憑空消失（沒有反向下載）。
 */
import { computed, type ComputedRef, type Ref } from 'vue'

import type { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import { useIsPwaStandalone } from './useIsPwaStandalone'
import { useLocalMirrorPreference } from './useLocalMirrorPreference'

export type ModuleAccessMode = 'local_only_forced' | 'local_only_by_choice' | 'synced'

export interface UseModuleSyncModeReturn {
  mode: ComputedRef<ModuleAccessMode>
  hasModulePermission: ComputedRef<boolean>
  isSyncEnabled: ComputedRef<boolean>
  isLocalOnly: ComputedRef<boolean>
  /** 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好 */
  shouldReadLocalMirror: ComputedRef<boolean>
  setSyncEnabled: (enabled: boolean) => void
  /** 裝置是否為已安裝的 PWA standalone；同步開關 UI 只在這裡是 true 時才該讓使用者調整
   *  （見上方 `mode` 的說明），非 PWA 分頁一律視為已同步，不提供可切換的本機模式。 */
  isPwaStandalone: Ref<boolean>
}

export function useModuleSyncMode(moduleCode: SystemModuleCode): UseModuleSyncModeReturn {
  const authStore = useAuthStore()
  const syncSettingsStore = useSyncSettingsStore()
  const { isPwaStandalone } = useIsPwaStandalone()
  const { shouldUseLocalMirror } = useLocalMirrorPreference()

  const hasModulePermission = computed(() => authStore.hasModule(moduleCode))
  const isSyncEnabled = computed(() => syncSettingsStore.isSyncEnabled(moduleCode))

  const mode = computed<ModuleAccessMode>(() => {
    if (!hasModulePermission.value) return 'local_only_forced'
    if (!isPwaStandalone.value) return 'synced'
    return isSyncEnabled.value ? 'synced' : 'local_only_by_choice'
  })

  const isLocalOnly = computed(() => mode.value !== 'synced')
  const shouldReadLocalMirror = computed(() => isLocalOnly.value || shouldUseLocalMirror.value)

  const setSyncEnabled = (enabled: boolean): void => {
    syncSettingsStore.setSyncEnabled(moduleCode, enabled)
  }

  return {
    mode,
    hasModulePermission,
    isSyncEnabled,
    isLocalOnly,
    shouldReadLocalMirror,
    setSyncEnabled,
    isPwaStandalone,
  }
}
