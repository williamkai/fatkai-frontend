import { defaultMessageBoxAlertOptions } from '@/core/messageBoxDefaults'
import { SystemModuleCode, UserRole } from '@/core/types'
import { createRouter, createWebHistory } from 'vue-router'

import adminRoutes from '@/features/admin/routes'
import loginRoutes from '@/features/auth/routes'
import bodymetricRoutes from '@/features/body-metric/routes'
import dietLogRoutes from '@/features/diet-log/routes'
import exerciseLibraryRoutes from '@/features/exercise-library/routes'
import foodLibraryRoutes from '@/features/food-library/routes'
import homeRoutes from '@/features/home/routes'
import noteRoutes from '@/features/note/routes'
import userprofileRoutes from '@/features/user/routes'
import workoutLogRoutes from '@/features/workout-log/routes'

import AdminLayout from '@/layouts/AdminLayout.vue'
import MainLayout from '@/layouts/MainLayout.vue'

import { evaluateRouteAccess, mergeRouteMetaFromMatched } from '@/core/navigationGuard'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    requiresGuest?: boolean
    allowedRoles?: UserRole[]
    requiredModule?: SystemModuleCode
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: MainLayout,
      children: [
        ...homeRoutes,
        ...foodLibraryRoutes,
        ...exerciseLibraryRoutes,
        ...dietLogRoutes,
        ...workoutLogRoutes,
        ...bodymetricRoutes,
        ...loginRoutes,
        ...userprofileRoutes,
        ...noteRoutes,
        {
          path: 'dashboard',
          name: 'dashboard',
          redirect: '/admin',
          meta: { requiresAuth: true },
        },
      ],
    },
    {
      path: '/admin',
      component: AdminLayout,
      redirect: '/admin/users',
      meta: {
        requiresAuth: true,
        allowedRoles: [UserRole.ADMIN],
      },
      children: [...adminRoutes],
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

router.beforeEach((to, _from, next) => {
  const authStore = useAuthStore()
  const decision = evaluateRouteAccess(mergeRouteMetaFromMatched(to), {
    isLoggedIn: authStore.isLoggedIn, // ⬅️ 修改這裡
    userRole: authStore.user?.role_name,
    hasModule: (code) => authStore.hasModule(code),
  })

  if (decision.kind === 'redirect') {
    if (decision.notify === 'login') {
      ElMessage.warning('請先登入')
    } else if (decision.notify === 'role') {
      ElMessage.error('權限不足')
    } else if (decision.notify === 'module') {
      ElMessageBox.alert('您尚未開通此模組權限，請升級或聯絡管理員。', '權限不足', {
        type: 'warning',
        ...defaultMessageBoxAlertOptions(),
      }).catch(() => {})
    }
    return next(decision.path)
  }

  next()
})

export default router
