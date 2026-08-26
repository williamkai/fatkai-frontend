import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/life-calculator',
    name: 'LifeCalculator',
    component: () => import('./views/LifeCalculatorView.vue'),
    meta: {
      title: '人生計算器',
      requiresAuth: true,
    },
  },
]

export default routes
