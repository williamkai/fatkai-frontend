import type { ComputedRef } from 'vue'
import { buildMenuGroups, type MenuGroupDef } from '@/config/navigation/menuConfig'
import type { MenuGroupItem } from '@/config/navigation/types'
import { useIsPwaStandalone } from '@/core/device/useIsPwaStandalone'
import type { SystemModuleCode } from '@/core/types'
import { hasRequiredModules, mergeRouteMetaFromMatched } from '@/router/navigationGuard'

/** 選單共用的路由檢查：未註冊功能落入無名稱的 catch-all 時，不顯示入口。 */
export function useMenuAccess(): (path: string) => boolean {
  const router = useRouter()
  const authStore = useAuthStore()
  const { isPwaStandalone } = useIsPwaStandalone()

  return (path: string): boolean => {
    const route = router.resolve(path)
    if (route.name == null) return false
    const meta = mergeRouteMetaFromMatched(route)
    if (meta.hideFromGuestMenu && !authStore.isLoggedIn) return false

    const auth = {
      hasModule: (code: SystemModuleCode) => authStore.hasModule(code),
      isPwaStandalone: isPwaStandalone.value,
    }
    return hasRequiredModules(meta, auth)
  }
}

/** 依已註冊路由與模組權限過濾導覽分群，與路由守衛共用 hasRequiredModules。 */
export function useMenuGroups(groupDefs: MenuGroupDef[]): ComputedRef<MenuGroupItem[]> {
  const canAccess = useMenuAccess()
  return computed<MenuGroupItem[]>(() => buildMenuGroups(groupDefs, { canAccess }))
}
