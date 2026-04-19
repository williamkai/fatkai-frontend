/**
 * 首頁、關於、新手指南巢狀路由，以及相容用 `/dashboard` 轉址至後台。
 */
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
        meta: { title: '飲食紀錄指南' },
      },
      {
        path: 'workout',
        name: 'guide-workout',
        component: () => import('./views/guide/GuideWorkoutView.vue'),
        meta: { title: '健身紀錄指南' },
      },
      {
        path: 'body-metric',
        name: 'guide-body-metric',
        component: () => import('./views/guide/GuideBodyMetricView.vue'),
        meta: { title: '身體數據指南' },
      },
      {
        path: 'food-lib',
        name: 'guide-food-lib',
        component: () => import('./views/guide/GuideFoodLibView.vue'),
        meta: { title: '食物庫導覽' },
      },
      {
        path: 'exercise-lib',
        name: 'guide-exercise-lib',
        component: () => import('./views/guide/GuideExerciseLibView.vue'),
        meta: { title: '動作庫指南' },
      },
      {
        path: 'note',
        name: 'guide-note',
        component: () => import('./views/guide/GuideNoteView.vue'),
        meta: { title: '筆記功能指南' },
      },
      {
        path: 'file',
        name: 'guide-file',
        component: () => import('./views/guide/GuideFileView.vue'),
        meta: { title: '檔案保存指南' },
      },
    ],
  },
  /** 相容舊書籤／連結：/dashboard；需登入，導向 /admin（與其他主站子路由同層，供路由守衛合併 meta） */
  {
    path: 'dashboard',
    name: 'dashboard',
    redirect: '/admin',
    meta: { requiresAuth: true },
  },
]

export default routes
