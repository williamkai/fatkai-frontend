import type { RouteRecordRaw } from 'vue-router'

import { parseResourceRouteId } from '@/core/utils/routeId'
import { parseMealSessionId } from './utils/mealSessionItems'

export const restaurantRoutes: RouteRecordRaw[] = [
  {
    path: 'restaurant/carts',
    name: 'restaurant-carts',
    component: () => import('./views/RestaurantCartsView.vue'),
    meta: { title: '我的購物車', requiresAuth: true },
  },
  {
    path: 'restaurant',
    name: 'restaurant-sessions',
    component: () => import('./views/RestaurantSessionListView.vue'),
    meta: { title: '餐廳點餐', requiresAuth: true },
  },
  {
    path: 'restaurant/sessions/:id',
    name: 'restaurant-session-menu',
    component: () => import('./views/RestaurantSessionMenuView.vue'),
    meta: { title: '餐次菜單', requiresAuth: true },
    beforeEnter: (to) =>
      parseResourceRouteId(to.params.id) === null
        ? { name: 'restaurant-sessions', replace: true }
        : true,
  },
]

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
  {
    path: 'restaurant/sessions/:id',
    name: 'admin-restaurant-session-items',
    component: () => import('./views/AdminMealSessionItemsView.vue'),
    meta: { title: '餐次菜色' },
    beforeEnter: (to) =>
      parseMealSessionId(to.params.id) === null
        ? { name: 'admin-restaurant-sessions', replace: true }
        : true,
  },
  {
    path: 'restaurant/settings',
    name: 'admin-restaurant-settings',
    component: () => import('./views/AdminRestaurantSettingsView.vue'),
    meta: { title: '餐廳設定' },
  },
]
