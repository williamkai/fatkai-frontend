import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/date-invites',
    name: 'DateInviteHome',
    component: () => import('./views/DateInviteHomeView.vue'),
    meta: {
      title: '約會邀請',
      requiresAuth: true,
      requiredModule: SystemModuleCode.DATE_INVITE,
    },
  },
  {
    path: '/date-invites/create',
    name: 'DateInviteCreate',
    component: () => import('./views/DateInviteCreateView.vue'),
    meta: {
      title: '建立約會邀請',
      requiresAuth: true,
      requiredModule: SystemModuleCode.DATE_INVITE,
    },
  },
  {
    path: '/date-invites/:id',
    name: 'DateInviteDetail',
    component: () => import('./views/DateInviteDetailRouteView.vue'),
    meta: {
      title: '約會邀請詳情',
      requiresAuth: true,
      requiredModule: SystemModuleCode.DATE_INVITE,
    },
  },
]

export default routes

/**
 * 訪客端：免登入、靠 token 存取（token 放在 URL fragment `#tk=`，見 utils/guestToken.ts），不掛 MainLayout，比照 auth/routes.ts 的 GoogleCallback
 * 不加 requiresAuth/requiresGuest；兩個 skip 旗標避免受邀者剛好也是本站使用者、
 * 但還沒填性別/同步偏好時被導去引導精靈，擋掉這個公開頁面。
 */
export const dateInviteGuestRoutes: RouteRecordRaw[] = [
  {
    path: '/date-invites/guest',
    name: 'DateInviteGuest',
    component: () => import('./views/DateInviteGuestView.vue'),
    meta: {
      title: '約會邀請',
      skipGenderGate: true,
      skipSyncPreferenceGate: true,
    },
  },
]
