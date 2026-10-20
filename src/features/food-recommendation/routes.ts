import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'food-recommendation',
    name: 'FoodRecommendation',
    component: () => import('./views/FoodRecommendationView.vue'),
    meta: {
      title: '食物推薦',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FOOD_RECOMMENDATION,
    },
  },
]

export default routes
