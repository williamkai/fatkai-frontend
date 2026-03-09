import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/note',
    name: 'Note',
    component: () => import('./views/NoteView.vue'),
    meta: {
      title: '個人筆記',
      requiresAuth: true,
      requiredModule: SystemModuleCode.NOTE,
    },
  },
]

export default routes
