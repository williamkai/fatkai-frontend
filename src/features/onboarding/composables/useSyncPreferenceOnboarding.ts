import type { ComputedRef } from 'vue'

import { MODULE_NAME_MAP } from '@/core/constants'
import { useModuleSyncMode } from '@/core/offline/useModuleSyncMode'
import { SystemModuleCode } from '@/core/types'
import { useLocalMirrorPreferenceStore } from '@/stores/localMirrorPreference'

/** 只問這 4 個有本地優先讀寫機制的模組；FOOD_LIB/EXERCISE_LIB 目錄快取永遠背景同步，不獨立詢問 */
const ASKED_MODULES: SystemModuleCode[] = [
  SystemModuleCode.BODY_METRIC,
  SystemModuleCode.DIET_LOG,
  SystemModuleCode.WORKOUT_LOG,
  SystemModuleCode.FINANCE,
]

export interface SyncPreferenceModuleRow {
  code: SystemModuleCode
  label: string
  hasModulePermission: ComputedRef<boolean>
  isSyncEnabled: ComputedRef<boolean>
  setSyncEnabled: (enabled: boolean) => void
}

export interface UseSyncPreferenceOnboardingReturn {
  modules: SyncPreferenceModuleRow[]
  finish: () => void
}

export function useSyncPreferenceOnboarding(): UseSyncPreferenceOnboardingReturn {
  const router = useRouter()
  const localMirrorPreferenceStore = useLocalMirrorPreferenceStore()

  const modules: SyncPreferenceModuleRow[] = ASKED_MODULES.map((code) => {
    const { hasModulePermission, isSyncEnabled, setSyncEnabled } = useModuleSyncMode(code)
    return {
      code,
      label: MODULE_NAME_MAP[code],
      hasModulePermission,
      isSyncEnabled,
      setSyncEnabled,
    }
  })

  const finish = (): void => {
    localMirrorPreferenceStore.completeSyncPreferenceOnboarding()
    void router.push({ name: 'home' })
  }

  return { modules, finish }
}
