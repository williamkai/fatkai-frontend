// features/_template/routes.ts
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/template',
    name: 'Template',
    component: () => import('./views/TemplateView.vue'),
    meta: { title: '模板頁面', requiresAuth: true },
  },
]

export default routes
