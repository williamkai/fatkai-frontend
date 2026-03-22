import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'diet-log',
    name: 'DietLog',
    component: () => import('./views/DietLogView.vue'),
    meta: {
      title: '飲食紀錄',
      requiresAuth: true,
      requiredModule: SystemModuleCode.DIET_LOG,
    },
  },
]

export default routes
