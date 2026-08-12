import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

// routes.ts 是 App 啟動時唯一保證 eager 執行的入口（router/index.ts 頂層靜態 import），
// 借用來觸發 offline 背景同步的模組註冊，跟路由本身無關，見 registerSync.ts。
import './offline/registerSync'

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
