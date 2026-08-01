import type { ComputedRef } from 'vue'

import { SystemModuleCode } from '@/core/types'

/**
 * - `local_only_forced`：沒有 FINANCE 模組權限（多數使用者的預設狀態，FINANCE 不在
 *   DEFAULT_ACTIVE_MODULES 內）。資料只存本機 Dexie，完全不打後端 API。
 * - `local_only_by_choice`：有權限，但使用者自己選擇不同步（syncSettings 開關關閉，
 *   Finance 預設就是關閉，見 stores/syncSettings.ts）。同樣完全走本機。
 * - `synced`：有權限且使用者主動開啟同步。走既有的線上 API 路徑，行為與同步前完全一致。
 */
export type FinanceAccessMode = 'local_only_forced' | 'local_only_by_choice' | 'synced'

export interface UseFinanceAccessModeReturn {
  mode: ComputedRef<FinanceAccessMode>
  hasModulePermission: ComputedRef<boolean>
  isLocalOnly: ComputedRef<boolean>
  isSyncEnabled: ComputedRef<boolean>
  setSyncEnabled: (enabled: boolean) => void
}

export function useFinanceAccessMode(): UseFinanceAccessModeReturn {
  const authStore = useAuthStore()
  const syncSettingsStore = useSyncSettingsStore()

  const hasModulePermission = computed(() => authStore.hasModule(SystemModuleCode.FINANCE))
  const isSyncEnabled = computed(() => syncSettingsStore.isSyncEnabled(SystemModuleCode.FINANCE))

  const mode = computed<FinanceAccessMode>(() => {
    if (!hasModulePermission.value) return 'local_only_forced'
    return isSyncEnabled.value ? 'synced' : 'local_only_by_choice'
  })

  const isLocalOnly = computed(() => mode.value !== 'synced')

  const setSyncEnabled = (enabled: boolean): void => {
    syncSettingsStore.setSyncEnabled(SystemModuleCode.FINANCE, enabled)
  }

  return {
    mode,
    hasModulePermission,
    isLocalOnly,
    isSyncEnabled,
    setSyncEnabled,
  }
}
