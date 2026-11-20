import type { RouteRecordRaw } from 'vue-router'
import { isShopEnabled } from '@/config/featureFlags'
import { UserRole } from '@/core/types'

const routes: RouteRecordRaw[] = [
  {
    path: 'files',
    name: 'admin-files',
    component: () => import('./views/AdminFileView.vue'),
    meta: { title: '檔案管理' },
  },
  {
    path: 'users',
    name: 'admin-users',
    component: () => import('./views/AdminUserView.vue'),
    meta: { title: '用戶管理' },
  },
  {
    path: 'modules',
    name: 'admin-modules',
    component: () => import('./views/AdminModuleView.vue'),
    meta: { title: '模組管理' },
  },
  {
    path: 'roles',
    name: 'admin-roles',
    component: () => import('./views/AdminRoleView.vue'),
    meta: { title: '角色管理' },
  },
  {
    path: 'foods',
    name: 'admin-foods',
    component: () => import('./views/AdminFoodView.vue'),
    meta: { title: '食物庫管理' },
  },
  {
    path: 'food-catalog',
    name: 'admin-food-catalog',
    component: () => import('./views/AdminFoodCatalogView.vue'),
    meta: { title: '食物廠商與分類' },
  },
  {
    path: 'food-import',
    name: 'admin-food-import',
    component: () => import('./views/AdminFoodImportView.vue'),
    meta: { title: '食物匯入' },
  },
  ...(isShopEnabled()
    ? [
        {
          path: 'shop',
          name: 'admin-shop',
          component: () => import('./views/AdminShopView.vue'),
          meta: { title: '商品管理' },
        },
        {
          path: 'shop-orders',
          name: 'admin-shop-orders',
          component: () => import('./views/AdminShopOrdersView.vue'),
          meta: { title: '訂單管理', requiresAuth: true, allowedRoles: [UserRole.ADMIN] },
        },
      ]
    : []),
  {
    path: 'exercises',
    name: 'admin-exercises',
    component: () => import('./views/AdminExerciseView.vue'),
    meta: { title: '動作庫管理' },
  },
  {
    path: 'image-transform',
    name: 'admin-image-transform',
    component: () => import('./views/AdminImageTransformView.vue'),
    meta: { title: '圖片轉換風格' },
  },
  {
    path: 'test-email',
    name: 'admin-test-email',
    component: () => import('./views/AdminTestEmailView.vue'),
    meta: { title: '測試信件' },
  },
  {
    path: 'notes/pending',
    name: 'admin-notes-pending',
    component: () => import('./views/AdminNoteReviewView.vue'),
    meta: { title: '筆記管理' },
  },
]

export default routes
