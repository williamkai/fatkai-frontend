/**
 * 應用程式路由：註冊 MainLayout／AdminLayout、合併各 feature 的 `routes.ts`，並掛載 `beforeEach`。
 * 是否允許進入某路徑的決策邏輯在同目錄的 `navigationGuard.ts`；此檔負責合併 meta、呼叫純函式後顯示提示並 return 轉向目標。
 */
import { createRouter, createWebHistory } from 'vue-router'

import { defaultMessageBoxAlertOptions } from '@/core/ui/messageBoxDefaults'
import { evaluateRouteAccess, mergeRouteMetaFromMatched } from './navigationGuard'
import { isPwaStandaloneNow } from '@/core/device/useIsPwaStandalone'
import { useLocalMirrorPreferenceStore } from '@/stores/localMirrorPreference'
import { SystemModuleCode, UserRole } from '@/core/types'

import AdminLayout from '@/layouts/AdminLayout.vue'
import MainLayout from '@/layouts/MainLayout.vue'

import adminRoutes from '@/features/admin/routes'
import loginRoutes from '@/features/auth/routes'
import bodymetricRoutes from '@/features/body-metric/routes'
import analyticsRoutes from '@/features/analytics/routes'
import chatRoutes from '@/features/chat/routes'
import dateInviteRoutes, { dateInviteGuestRoutes } from '@/features/date-invite/routes'
import dietLogRoutes from '@/features/diet-log/routes'
import exerciseLibraryRoutes from '@/features/exercise-library/routes'
import foodLibraryRoutes from '@/features/food-library/routes'
import homeRoutes from '@/features/home/routes'
import imageTransformRoutes from '@/features/image-transform/routes'
import lifeCalculatorRoutes from '@/features/life-calculator/routes'
import onboardingRoutes from '@/features/onboarding/routes'
import noteRoutes from '@/features/note/routes'
import userprofileRoutes from '@/features/user/routes'
import workoutLogRoutes from '@/features/workout-log/routes'
import financeRoutes from '@/features/finance/routes'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    requiresGuest?: boolean
    allowedRoles?: UserRole[]
    requiredModule?: SystemModuleCode
    requiredModulesAny?: SystemModuleCode[]
    /** 須同時開通陣列內所有模組（diet-log／workout-log 等） */
    requiredModulesAll?: SystemModuleCode[]
    /** 略過「需先填性別／基本資料」類守衛（例如初次設定頁自身） */
    skipGenderGate?: boolean
    /** 略過「裝置需完成逐模組同步偏好精靈」類守衛（例如該精靈頁面自身） */
    skipSyncPreferenceGate?: boolean
    /** 搭配 requiredModule：沒有模組權限時，PWA standalone 裝置仍放行走 Local-Only 模式
     *  （目前僅 Finance 使用，見 features/finance/routes.ts） */
    allowPwaLocalOnlyFallback?: boolean
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: MainLayout,
      // 子路由順序若調整，可能影響多筆規則同時匹配時的優先權；無衝突需求請維持現狀。
      children: [
        ...homeRoutes,
        ...analyticsRoutes,
        ...foodLibraryRoutes,
        ...exerciseLibraryRoutes,
        ...dietLogRoutes,
        ...workoutLogRoutes,
        ...bodymetricRoutes,
        ...userprofileRoutes,
        ...noteRoutes,
        ...financeRoutes,
        ...chatRoutes,
        ...lifeCalculatorRoutes,
        ...dateInviteRoutes,
        ...imageTransformRoutes,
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
    ...loginRoutes,
    ...onboardingRoutes,
    ...dateInviteGuestRoutes,
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

// 1. 移除第三個參數 next
router.beforeEach((to) => {
  const authStore = useAuthStore()
  const localMirrorPreferenceStore = useLocalMirrorPreferenceStore()
  const decision = evaluateRouteAccess(mergeRouteMetaFromMatched(to), {
    isLoggedIn: authStore.isLoggedIn,
    userRole: authStore.user?.role_name,
    userGender: authStore.user?.gender,
    hasModule: (code) => authStore.hasModule(code),
    isPwaStandalone: isPwaStandaloneNow(),
    hasCompletedSyncPreferenceOnboarding:
      localMirrorPreferenceStore.hasCompletedSyncPreferenceOnboarding,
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
    // 回傳轉向路徑 (Vue Router 4 會自動導向)
    return decision.path
  }

  // 2. 通過驗證時回傳 true（或不回傳），完全不需要呼叫 next()
  return true
})

/** 判斷是否為「部署後懶載入路由指向舊版已被覆蓋的 chunk 檔名」這類錯誤（見 M-OPS-01 code
 *  review）：PWA `registerType: 'autoUpdate'` 讓新 Service Worker 立刻接管已開啟的分頁，但分頁
 *  記憶體中尚未載入過的路由仍會對舊版雜湊檔名發 fetch；不同瀏覽器的錯誤訊息用詞不同，只能用
 *  關鍵字比對辨識這一類錯誤。 */
export function isStaleChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed/i.test(
    error.message,
  )
}

router.onError((error, to) => {
  // 偵測到懶載入路由對到舊版已消失的 chunk：這個分頁已經沒辦法靠 router 本身復原（重試一樣會
  // 再打到同一個消失的檔名），強制整頁重新整理，讓瀏覽器拿到最新的 index.html／chunk 對照表。
  if (isStaleChunkLoadError(error)) {
    window.location.href = to.fullPath
  }
})

export default router
