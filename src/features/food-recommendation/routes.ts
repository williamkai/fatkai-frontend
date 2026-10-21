import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'food-recommendation/blocklist',
    name: 'FoodRecommendationBlocklist',
    component: () => import('./views/FoodRecommendationBlocklistView.vue'),
    meta: {
      title: '推薦黑名單',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FOOD_RECOMMENDATION,
    },
  },
]

export default routes
