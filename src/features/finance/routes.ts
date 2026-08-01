import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'finance',
    name: 'Finance',
    component: () => import('./views/FinanceView.vue'),
    meta: {
      title: '財務管理',
      requiresAuth: true,
      // 刻意不設 requiredModule：Finance 是 Local-Only 模組，沒有 FINANCE 權限的使用者
      // 仍要能進來、走純本機模式——路由層只擋登入，模式判斷交給 useFinanceAccessMode()。
      // 見 docs（Local-Only 架構）與這次跟使用者確認過的決策。
    },
  },
]

export default routes
