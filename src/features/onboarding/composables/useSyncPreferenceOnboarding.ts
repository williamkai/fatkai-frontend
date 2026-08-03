import type { ComputedRef } from 'vue'

import { MODULE_NAME_MAP } from '@/core/constants'
import { useModuleSyncMode } from '@/core/offline/useModuleSyncMode'
import { checkAndSyncAllModules } from '@/core/offline/syncOrchestrator'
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
    // 使用者剛選完各模組同步開關，本機鏡像可能還是空的（第一次登入這台裝置）：
    // 立刻補一次跨模組同步檢查，否則要等下次重新整理或斷線恢復才會自動拉資料下來。
    void checkAndSyncAllModules().catch((error) => {
      console.warn(
        '[onboarding] 同步偏好設定完成後的同步檢查失敗，稍後可透過各模組頁面手動同步',
        error,
      )
    })
    void router.push({ name: 'home' })
  }

  return { modules, finish }
}
