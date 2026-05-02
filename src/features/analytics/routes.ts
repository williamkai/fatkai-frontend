import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'analytics',
    name: 'Analytics',
    component: () => import('./views/AnalyticsView.vue'),
    meta: {
      title: '分析儀表板',
      requiresAuth: true,
      requiredModulesAny: [
        SystemModuleCode.DIET_LOG,
        SystemModuleCode.WORKOUT_LOG,
        SystemModuleCode.BODY_METRIC,
      ],
    },
  },
]

export default routes
