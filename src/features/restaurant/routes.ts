import type { RouteRecordRaw } from 'vue-router'

/** 掛在 AdminLayout（/admin）之下；角色守衛由父路由 `allowedRoles: [ADMIN]` 統一套用 */
export const restaurantAdminRoutes: RouteRecordRaw[] = [
  {
    path: 'restaurant/menu-items',
    name: 'admin-restaurant-menu-items',
    component: () => import('./views/AdminMenuItemView.vue'),
    meta: { title: '餐廳菜單' },
  },
  {
    path: 'restaurant/sessions',
    name: 'admin-restaurant-sessions',
    component: () => import('./views/AdminMealSessionView.vue'),
    meta: { title: '訂購餐次' },
  },
]
