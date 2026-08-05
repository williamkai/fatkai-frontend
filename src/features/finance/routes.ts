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
      // Local-Only 模式只保留給 PWA standalone 裝置：沒有 FINANCE 權限的一般瀏覽器分頁一律擋下，
      // 走傳統「先申請模組」流程；只有已安裝 PWA 才放行走純本機模式（見 useFinanceAccessMode.ts）。
      allowPwaLocalOnlyFallback: true,
    },
  },
]

export default routes
