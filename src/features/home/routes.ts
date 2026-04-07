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
  {
    path: 'guide',
    component: () => import('./views/GuideView.vue'), // 轉為 Layout 容器
    children: [
      {
        path: '', // 預設首頁
        name: 'Guide',
        component: () => import('./views/guide/GuideIntroView.vue'),
        meta: { title: '新手上路與規範' },
      },
      {
        path: 'diet',
        name: 'guide-diet',
        component: () => import('./views/guide/GuideDietView.vue'),
        meta: { title: '飲食紀錄教學' },
      },
      {
        path: 'workout',
        name: 'guide-workout',
        component: () => import('./views/guide/GuideWorkoutView.vue'),
        meta: { title: '健身紀錄教學' },
      },
      // 未來新增其他模組教學只需在這裡加路由
    ],
  },
]

export default routes
