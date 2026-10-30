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
      // 搜尋食物走 FOOD_LIB 守衛的 /food-items，缺模組時在路由層擋下而不是進頁後搜尋才 403
      requiredModulesAll: [SystemModuleCode.FOOD_RECOMMENDATION, SystemModuleCode.FOOD_LIB],
    },
  },
]

export default routes
