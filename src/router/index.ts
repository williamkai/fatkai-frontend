import { SystemModuleCode, UserRole } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { ElMessage } from 'element-plus'
import { createRouter, createWebHistory } from 'vue-router'

// Layouts (Layout 通常建議預先載入，因為它是骨架)
import adminRoutes from '@/features/admin/routes'
import dietLogRoutes from '@/features/diet-log/routes'
import exerciseLibraryRoutes from '@/features/exercise-library/routes'
import foodLibraryRoutes from '@/features/food-library/routes'
import homeRoutes from '@/features/home/routes'
import workoutLogRoutes from '@/features/workout-log/routes'

import AdminLayout from '@/layouts/AdminLayout.vue'
import MainLayout from '@/layouts/MainLayout.vue'
// ★★★ 注意：這裡把原本一大串 View 的 import 刪掉了 ★★★

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    // === 前台 ===
    {
      path: '/',
      component: MainLayout,
      children: [
        // Home + About
        ...homeRoutes,
        ...foodLibraryRoutes,
        ...exerciseLibraryRoutes,
        ...dietLogRoutes,
        ...workoutLogRoutes,
        {
          path: '/login',
          name: 'login',
          component: () => import('@/views/LoginView.vue'),
          meta: { requiresGuest: true },
        },
        {
          path: 'note',
          name: 'note',
          component: () => import('@/views/NoteView.vue'),
          meta: { requiresAuth: true, requiredModule: SystemModuleCode.NOTE },
        },
        {
          path: 'profile',
          name: 'user-profile',
          component: () => import('@/views/UserProfileView.vue'),
          meta: { requiresAuth: true },
        },
        {
          path: 'dashboard',
          name: 'dashboard',
          redirect: '/admin',
          meta: { requiresAuth: true },
        },
      ],
    },
    // === 後台路由 ===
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
    // === 404 路由 ===
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

// ... 下面的 router.beforeEach 保持原樣，不需要改 ...
// 因為你的邏輯是通用的「權限管理」，放在這裡是最棒的

router.beforeEach((to, from, next) => {
  const authStore = useAuthStore()
  const isLoggedIn = !!authStore.token
  const userRole = authStore.user?.role_name ?? ''

  if (to.meta.requiresAuth && !isLoggedIn) {
    ElMessage.warning('請先登入')
    return next('/login')
  }

  if (to.meta.requiresGuest && isLoggedIn) {
    if (userRole === UserRole.ADMIN) {
      return next('/home') // 或是 /admin，看你首頁想定哪
    }
    return next('/home')
  }

  const allowedRoles = to.meta.allowedRoles as string[] | undefined
  if (allowedRoles) {
    if (!allowedRoles.includes(userRole)) {
      ElMessage.error('權限不足')
      return next('/')
    }
  }

  const requiredModule = to.meta.requiredModule as SystemModuleCode | undefined
  if (requiredModule) {
    if (!authStore.hasModule(requiredModule)) {
      ElMessage.warning('您尚未開通此模組權限')
      // 若無權限，導回首頁 (之後可以導向「申請模組頁面」)
      return next('/')
    }
  }

  next()
})

export default router
