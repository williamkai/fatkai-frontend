// features/_template/routes.ts
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/user/profile',
    name: 'UserProfile',
    component: () => import('./views/UserProfileView.vue'),
    meta: { title: '用戶資料', requiresAuth: true },
  },
]

export default routes
