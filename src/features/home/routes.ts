/**
 * 首頁、關於與新手指南巢狀路由。
 */
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '',
    name: 'home',
    component: () => import('./views/HomeView.vue'),
    meta: {
      title: '首頁',
      description: 'Kai Studio 提供飲食紀錄、健身追蹤、身體數據管理與個人化生活紀錄工具。',
    },
  },
  {
    path: 'hub',
    name: 'hub',
    component: () => import('./views/HubView.vue'),
    meta: {
      title: '功能',
    },
  },
  {
    path: 'about',
    name: 'about',
    component: () => import('./views/AboutView.vue'),
    meta: {
      title: '關於',
      description: '關於 Kai Studio：一個人開發的個人化飲食、健身與生活紀錄平台。',
    },
  },
  {
    path: 'articles',
    name: 'PublicNoteList',
    component: () => import('@/features/note/views/PublicNoteListView.vue'),
    meta: {
      title: '公開文章',
      description: 'Kai Studio 公開文章列表，分享飲食、健身與自我管理相關的紀錄與心得。',
    },
  },
  {
    path: 'articles/:id',
    name: 'PublicNoteDetail',
    component: () => import('@/features/note/views/PublicNoteDetailView.vue'),
    meta: {
      title: '公開文章',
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
        meta: {
          title: '新手上路與規範',
          description: 'Kai Studio 新手上路指南，快速了解平台功能與使用規範。',
        },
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
]

export default routes
