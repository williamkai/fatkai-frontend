import type { ComputedRef } from 'vue'
import { buildMenuGroups, type MenuGroupDef } from '@/config/navigation/menuConfig'
import type { MenuGroupItem } from '@/config/navigation/types'
import { useIsPwaStandalone } from '@/core/device/useIsPwaStandalone'
import type { SystemModuleCode } from '@/core/types'
import { hasRequiredModules, mergeRouteMetaFromMatched } from '@/core/router/navigationGuard'

/**
 * 依使用者模組權限過濾導覽分群。項目可見性直接讀該 path 的 route meta，
 * 與路由守衛共用 hasRequiredModules，避免選單看得到、點進去卻被擋。
 */
export function useMenuGroups(groupDefs: MenuGroupDef[]): ComputedRef<MenuGroupItem[]> {
  const router = useRouter()
  const authStore = useAuthStore()
  const { isPwaStandalone } = useIsPwaStandalone()

  return computed<MenuGroupItem[]>(() => {
    const auth = {
      hasModule: (code: SystemModuleCode) => authStore.hasModule(code),
      isPwaStandalone: isPwaStandalone.value,
    }
    return buildMenuGroups(groupDefs, {
      canAccess: (path) =>
        hasRequiredModules(mergeRouteMetaFromMatched(router.resolve(path)), auth),
    })
  })
}
