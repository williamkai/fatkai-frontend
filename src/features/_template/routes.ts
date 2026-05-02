// 模板
import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'template',         // replace with kebab-case path
    name: 'Template',         // replace with PascalCase route name
    component: () => import('./views/TemplateView.vue'),
    meta: {
      title: '功能標題',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FOOD_LIB, // replace or remove
    },
  },
]

export default routes

