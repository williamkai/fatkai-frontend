import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'food-library',
    name: 'FoodLibrary',
    component: () => import('./views/FoodLibraryView.vue'),
    meta: {
      title: '食物資料庫',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FOOD_LIB,
    },
  },
]

export default routes
