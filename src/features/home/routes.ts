// features/_template/routes.ts
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '',
    name: 'home',
    component: () => import('./views/HomeView.vue'),
    meta: {
      title: '首頁',
    },
  },
  {
    path: 'about',
    name: 'about',
    component: () => import('./views/AboutView.vue'),
    meta: {
      title: '關於',
    },
  },
]

export default routes
