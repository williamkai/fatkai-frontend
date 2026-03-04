// src/features/food-library/routes.ts
import type { RouteRecordRaw } from 'vue-router'
import { SystemModuleCode } from '@/core/types' // 記得引用你的常數

const routes: RouteRecordRaw[] = [
  {
    path: 'food-library', // 注意：如果是 Layout 的子路由，這裡通常不加斜線 /
    name: 'FoodLibrary',
    component: () => import('./views/FoodLibraryView.vue'),
    meta: {
      title: '食物資料庫',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FOOD_LIB, // 把原本的邏輯搬過來
    },
  },
]

export default routes
