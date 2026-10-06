import type { ComputedRef, Ref } from 'vue'

import { MODULE_NAME_MAP } from '@/config/modules'
import { SystemModuleCode } from '@/core/types'

export interface UseCoachingAccessReturn {
  /** 是否持有教練 Module（管理員視為持有） */
  isCoach: ComputedRef<boolean>
  canUseTemplates: ComputedRef<boolean>
  /** 教練 Module 的申請狀態；尚未載入完成為 null */
  applyStatus: ComputedRef<string | null>
  isLoadingModules: Ref<boolean>
  isApplying: ComputedRef<boolean>
  applyForCoach: () => Promise<void>
}

/**
 * 教練身分來自 Module，不是系統 Role：持有 FITNESS_COACHING 才顯示教練操作，
 * 否則提供申請入口（沿用既有模組申請流程，核准由管理員處理）。
 */
export function useCoachingAccess(): UseCoachingAccessReturn {
  const authStore = useAuthStore()
  const { modules, isLoadingModules, applyingModuleCode, applyModule } = useUserModule()

  const isCoach = computed(() => authStore.hasModule(SystemModuleCode.FITNESS_COACHING))
  const canUseTemplates = computed<boolean>(
    () => isCoach.value && authStore.hasModule(SystemModuleCode.EXERCISE_LIB),
  )
  const applyStatus = computed(
    () =>
      modules.value.find((m) => m.code === SystemModuleCode.FITNESS_COACHING)?.current_status ??
      null,
  )
  const isApplying = computed(() => applyingModuleCode.value === SystemModuleCode.FITNESS_COACHING)

  const applyForCoach = (): Promise<void> =>
    applyModule(
      SystemModuleCode.FITNESS_COACHING,
      MODULE_NAME_MAP[SystemModuleCode.FITNESS_COACHING],
    )

  return { isCoach, canUseTemplates, applyStatus, isLoadingModules, isApplying, applyForCoach }
}
