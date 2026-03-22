import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'workout-log',
    name: 'WorkoutLog',
    component: () => import('./views/WorkoutLogView.vue'),
    meta: {
      title: '訓練日誌',
      requiresAuth: true,
      requiredModule: SystemModuleCode.WORKOUT_LOG,
    },
  },
]

export default routes
