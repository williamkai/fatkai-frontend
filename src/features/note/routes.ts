import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/note',
    component: () => import('./layouts/NoteLayout.vue'),
    meta: {
      title: '個人筆記',
      requiresAuth: true,
      requiredModule: SystemModuleCode.NOTE,
    },
    children: [
      {
        path: '',
        name: 'NoteList',
        component: () => import('./views/NoteListView.vue'),
        meta: { title: '筆記清單' },
      },
      {
        path: 'create',
        name: 'NoteCreate',
        component: () => import('./views/NoteEditView.vue'),
        meta: { title: '新增筆記' },
      },
      {
        path: ':id',
        name: 'NoteDetail',
        component: () => import('./views/NoteDetailView.vue'),
        meta: { title: '查看筆記' },
      },
      {
        path: ':id/edit',
        name: 'NoteEdit',
        component: () => import('./views/NoteEditView.vue'),
        meta: { title: '編輯筆記' },
      },
    ],
  },
]

export default routes
