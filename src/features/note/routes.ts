import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

// 修改點：將型別改為 RouteRecordRaw[] 並放入陣列中
const routes: RouteRecordRaw[] = [
  {
    path: '/note',
    // 這裡會渲染在 MainLayout 的 <router-view /> 中
    component: () => import('./layouts/NoteLayout.vue'),
    meta: {
      title: '個人筆記',
      requiresAuth: true,
      requiredModule: SystemModuleCode.NOTE,
    },
    children: [
      {
        path: '', // 對應 /note
        name: 'NoteList',
        component: () => import('./views/NoteListView.vue'),
        meta: { title: '筆記清單' },
      },
      {
        path: 'create', // 對應 /note/create
        name: 'NoteCreate',
        component: () => import('./views/NoteEditView.vue'),
        meta: { title: '新增筆記' },
      },
      {
        path: ':id', // 對應 /note/:id
        name: 'NoteDetail',
        component: () => import('./views/NoteDetailView.vue'),
        meta: { title: '查看筆記' },
      },
      {
        path: ':id/edit', // 對應 /note/:id/edit
        name: 'NoteEdit',
        component: () => import('./views/NoteEditView.vue'),
        meta: { title: '編輯筆記' },
      },
    ],
  },
]

export default routes
