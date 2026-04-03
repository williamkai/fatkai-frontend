import { SystemModuleCode, UserRole } from '@/core/types'
import { createRouter, createWebHistory } from 'vue-router'

import adminRoutes from '@/features/admin/routes'
import loginRoutes from '@/features/auth/routes'
import dietLogRoutes from '@/features/diet-log/routes'
import exerciseLibraryRoutes from '@/features/exercise-library/routes'
import foodLibraryRoutes from '@/features/food-library/routes'
import homeRoutes from '@/features/home/routes'
import noteRoutes from '@/features/note/routes'
import userprofileRoutes from '@/features/user/routes'
import workoutLogRoutes from '@/features/workout-log/routes'
import bodymetricRoutes from '@/features/body-metric/routes'

import AdminLayout from '@/layouts/AdminLayout.vue'
import MainLayout from '@/layouts/MainLayout.vue'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    requiresGuest?: boolean
    allowedRoles?: UserRole[] | string[]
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

router.beforeEach((to, from, next) => {
  const authStore = useAuthStore()
  const isLoggedIn = !!authStore.token
  const userRole = authStore.user?.role_name

  if (to.meta.requiresAuth && !isLoggedIn) {
    ElMessage.warning('請先登入')
    return next('/login')
  }

  if (to.meta.requiresGuest && isLoggedIn) {
    return next('/home')
  }

  const allowedRoles = to.meta.allowedRoles
  if (allowedRoles) {
    if (!userRole || !allowedRoles.includes(userRole as UserRole)) {
      ElMessage.error('權限不足')
      return next('/')
    }
  }

  const requiredModule = to.meta.requiredModule
  if (requiredModule) {
    if (!authStore.hasModule(requiredModule)) {
      ElMessageBox.alert('您尚未開通此模組權限，請升級或聯絡管理員。', '權限不足', {
        confirmButtonText: '我知道了',
        type: 'warning', // 👉 改為 warning
        center: true,
        roundButton: true,
      }).catch(() => {})
      return next('/')
    }
  }

  next()
})

export default router
