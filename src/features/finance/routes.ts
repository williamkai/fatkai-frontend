import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'finance',
    name: 'FinanceDashboard',
    component: () => import('./views/FinanceDashboardView.vue'),
    meta: {
      title: '財務儀表板',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FINANCE,
    },
  },
  {
    path: 'finance/transactions',
    name: 'FinanceTransactions',
    component: () => import('./views/FinanceTransactionView.vue'),
    meta: {
      title: '交易記錄',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FINANCE,
    },
  },
  {
    path: 'finance/accounts',
    name: 'FinanceAccounts',
    component: () => import('./views/FinanceAccountView.vue'),
    meta: {
      title: '帳戶管理',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FINANCE,
    },
  },
  {
    path: 'finance/budgets',
    name: 'FinanceBudgets',
    component: () => import('./views/FinanceBudgetView.vue'),
    meta: {
      title: '預算管理',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FINANCE,
    },
  },
  {
    path: 'finance/goals',
    name: 'FinanceGoals',
    component: () => import('./views/FinanceGoalView.vue'),
    meta: {
      title: '儲蓄目標',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FINANCE,
    },
  },
  {
    path: 'finance/reports',
    name: 'FinanceReports',
    component: () => import('./views/FinanceReportView.vue'),
    meta: {
      title: '財務報表',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FINANCE,
    },
  },
  {
    path: 'finance/categories',
    name: 'FinanceCategories',
    component: () => import('./views/FinanceCategoryView.vue'),
    meta: {
      title: '分類管理',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FINANCE,
    },
  },
]

export default routes
