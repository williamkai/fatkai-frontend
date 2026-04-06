import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'body-metric',
    name: 'BodyMetric',
    component: () => import('./views/BodyMetricView.vue'),
    meta: {
      title: '身體數據資料庫',
      requiresAuth: true,
      requiredModule: SystemModuleCode.BODY_METRIC,
    },
  },
]

export default routes
