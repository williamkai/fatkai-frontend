import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

// routes.ts 是 App 啟動時唯一保證 eager 執行的入口（router/index.ts 頂層靜態 import），
// 借用來觸發 offline 背景同步的模組註冊，跟路由本身無關，見 registerSync.ts。
import './offline/registerSync'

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
