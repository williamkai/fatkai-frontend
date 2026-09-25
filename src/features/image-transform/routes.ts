import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/image-transforms',
    name: 'ImageTransformHome',
    component: () => import('./views/ImageTransformHomeView.vue'),
    meta: {
      title: '圖片卡通化',
      requiresAuth: true,
      requiredModule: SystemModuleCode.IMAGE_TOON,
    },
  },
  {
    path: '/image-transforms/:id',
    name: 'ImageTransformDetail',
    component: () => import('./views/ImageTransformDetailView.vue'),
    meta: {
      title: '轉換結果',
      requiresAuth: true,
      requiredModule: SystemModuleCode.IMAGE_TOON,
    },
  },
]

export default routes
