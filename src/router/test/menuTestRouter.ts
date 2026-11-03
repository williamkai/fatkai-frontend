/**
 * 測試用 router：掛上與 router/index.ts 相同的 MainLayout 子路由（不含 layout 元件與 beforeEach），
 * 讓導覽選單相關 spec 透過 router.resolve(path) 讀到真實 route meta。
 */
import { createMemoryHistory, createRouter, type Router } from 'vue-router'

import analyticsRoutes from '@/features/analytics/routes'
import bodymetricRoutes from '@/features/body-metric/routes'
import coachingRoutes from '@/features/coaching/routes'
import chatRoutes from '@/features/chat/routes'
import dateInviteRoutes from '@/features/date-invite/routes'
import dietLogRoutes from '@/features/diet-log/routes'
import exerciseLibraryRoutes from '@/features/exercise-library/routes'
import financeRoutes from '@/features/finance/routes'
import foodLibraryRoutes from '@/features/food-library/routes'
import foodRecommendationRoutes from '@/features/food-recommendation/routes'
import homeRoutes from '@/features/home/routes'
import imageTransformRoutes from '@/features/image-transform/routes'
import lifeCalculatorRoutes from '@/features/life-calculator/routes'
import noteRoutes from '@/features/note/routes'
import { restaurantRoutes } from '@/features/restaurant/routes'
import workoutLogRoutes from '@/features/workout-log/routes'

export function createMenuTestRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/',
        component: { render: () => null },
        children: [
          ...homeRoutes,
          ...analyticsRoutes,
          ...foodLibraryRoutes,
          ...foodRecommendationRoutes,
          ...exerciseLibraryRoutes,
          ...dietLogRoutes,
          ...workoutLogRoutes,
          ...coachingRoutes,
          ...bodymetricRoutes,
          ...noteRoutes,
          ...financeRoutes,
          ...chatRoutes,
          ...lifeCalculatorRoutes,
          ...dateInviteRoutes,
          ...imageTransformRoutes,
          ...restaurantRoutes,
        ],
      },
    ],
  })
}
