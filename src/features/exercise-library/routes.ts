import { SystemModuleCode } from '@/core/types' // 記得引用你的常數
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'exercise-library',
    name: 'ExerciseLibrary',
    component: () => import('./views/ExerciseLibraryView.vue'),
    meta: {
      title: '動作資料庫',
      requiresAuth: true,
      requiredModule: SystemModuleCode.EXERCISE_LIB,
    },
  },
]

export default routes
