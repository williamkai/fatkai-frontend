import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'finance',
    name: 'Finance',
    component: () => import('./views/FinanceView.vue'),
    meta: {
      title: '財務管理',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FINANCE,
    },
  },
]

export default routes
