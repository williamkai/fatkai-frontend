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
  {
    path: 'food-recommendation/blocklist/add',
    name: 'FoodRecommendationBlocklistAdd',
    component: () => import('./views/FoodRecommendationBlocklistAddView.vue'),
    meta: {
      title: '新增推薦黑名單',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FOOD_RECOMMENDATION,
    },
  },
]

export default routes
