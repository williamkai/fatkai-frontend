import { SystemModuleCode } from '@/core/types' // 記得引用你的常數
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'exercise-library', // 注意：如果是 Layout 的子路由，這裡通常不加斜線 /
    name: 'ExerciseLibrary',
    component: () => import('./views/ExerciseLibraryView.vue'),
    meta: {
      title: '動作資料庫',
      requiresAuth: true,
      requiredModule: SystemModuleCode.EXERCISE_LIB, // 把原本的邏輯搬過來
    },
  },
]

export default routes
