/**
 * 廣義化自 Finance 的 `useFinanceAccessMode.ts`：「模組權限 ∩ 本機同步開關」三態判斷，
 * 供任何有本地優先讀寫的模組使用，不限 Finance。
 *
 * - `local_only_forced`：沒有這個模組的權限。資料只存本機 Dexie，完全不打後端 API。
 * - `local_only_by_choice`：有權限，但使用者自己在 `syncSettingsStore` 關閉該模組同步。
 * - `synced`：有權限且開啟同步，走既有的線上 API／pull sync 路徑。
 */
import { computed, type ComputedRef } from 'vue'

import type { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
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
}

export function useModuleSyncMode(moduleCode: SystemModuleCode): UseModuleSyncModeReturn {
  const authStore = useAuthStore()
  const syncSettingsStore = useSyncSettingsStore()
  const { shouldUseLocalMirror } = useLocalMirrorPreference()

  const hasModulePermission = computed(() => authStore.hasModule(moduleCode))
  const isSyncEnabled = computed(() => syncSettingsStore.isSyncEnabled(moduleCode))

  const mode = computed<ModuleAccessMode>(() => {
    if (!hasModulePermission.value) return 'local_only_forced'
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
  }
}
