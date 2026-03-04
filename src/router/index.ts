import { useAuthStore } from '@/stores/auth'
import { SystemModuleCode, UserRole } from '@/utils/types'
import { ElMessage } from 'element-plus'
import { createRouter, createWebHistory } from 'vue-router'

// Layouts (Layout 通常建議預先載入，因為它是骨架)
import AdminLayout from '@/layouts/AdminLayout.vue'
import MainLayout from '@/layouts/MainLayout.vue'

// ★★★ 注意：這裡把原本一大串 View 的 import 刪掉了 ★★★

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    // === 前台路由 ===
    {
      path: '/',
      component: MainLayout,
      children: [
        {
          path: '',
          name: 'home',
          // ★★★ 改成這樣 (Lazy Loading) ★★★
          component: () => import('@/views/HomeView.vue'),
        },
        {
          path: 'about',
          name: 'about',
          component: () => import('@/views/AboutView.vue'),
        },
        {
          path: 'login',
          name: 'login',
          component: () => import('@/views/LoginView.vue'),
          meta: { requiresGuest: true },
        },
        {
          path: 'food-library',
          name: 'food-library',
          component: () => import('@/features/food-library/views/FoodLibraryView.vue'),
          meta: { requiresAuth: true, requiredModule: SystemModuleCode.FOOD_LIB },
        },
        {
          path: 'exercise-library',
          name: 'exercise-library',
          component: () => import('@/features/exercise-library/views/ExerciseLibraryView.vue'),
          meta: { requiresAuth: true, requiredModule: SystemModuleCode.EXERCISE_LIB },
        },
        {
          path: 'diet-logs',
          name: 'diet-logs',
          component: () => import('@/features/diet-log/views/DietLogView.vue'),
          meta: { requiresAuth: true, requiredModule: SystemModuleCode.DIET_LOG },
        },
        {
          path: 'workout-logs', // 健身紀錄
          name: 'workout-logs',
          // 這個之後再建，現在先指向 Home 或做一個暫時的 Placeholder
          // 或者先註解掉，不過為了導航欄測試，我們先讓它指向 Home 沒關係
          component: () => import('@/views/WorkoutLogView.vue'),
          meta: { requiresAuth: true, requiredModule: SystemModuleCode.WORKOUT_LOG },
        },
        {
          path: 'note', // 動作資料庫
          name: 'note',
          // 我們等一下會建立這個檔案
          component: () => import('@/views/NoteView.vue'),
          meta: { requiresAuth: true, requiredModule: SystemModuleCode.NOTE },
        },
        {
          path: 'profile',
          name: 'user-profile',
          component: () => import('@/views/UserProfileView.vue'),
          meta: { requiresAuth: true }, // 僅需登入即可訪問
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
      children: [
        {
          path: 'users',
          name: 'admin-users',
          component: () => import('@/views/AdminUserView.vue'),
        },
        {
          path: 'modules',
          name: 'admin-modules',
          component: () => import('@/views/AdminModuleView.vue'),
        },
        {
          path: 'roles',
          name: 'admin-roles',
          component: () => import('@/views/AdminRoleView.vue'),
        },
        // 未來如果有後台首頁，也可以用 lazy loading
        // { path: '', component: () => import('@/views/AdminDashboard.vue') }
      ],
    },

    // 404 處理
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
