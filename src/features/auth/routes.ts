import AuthLayout from '@/layouts/AuthLayout.vue'
import type { RouteRecordRaw } from 'vue-router'

/**
 * 頂層路由：改用 AuthLayout（保留 Header／BottomTabBar，拿掉 Footer），
 * 讓登入等單一動作頁面不會因為頁尾內容被拉長而需要捲動，同時仍可透過導覽返回首頁。
 */
const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    component: AuthLayout,
    children: [
      {
        path: '',
        name: 'Login',
        component: () => import('./views/LoginView.vue'),
        meta: { title: '登入頁面', requiresGuest: true },
      },
    ],
  },
  {
    path: '/register',
    component: AuthLayout,
    children: [
      {
        path: '',
        name: 'Register',
        component: () => import('./views/RegisterView.vue'),
        meta: { title: '註冊帳號', requiresGuest: true },
      },
    ],
  },
  {
    path: '/verify',
    component: AuthLayout,
    children: [
      {
        path: '',
        name: 'CompleteRegistration',
        component: () => import('./views/CompleteRegistrationView.vue'),
        // 不加 requiresGuest：只依信中的 token，已登入（例如另一個帳號）的人點連結也要能完成註冊
        // skipGenderGate：已登入但尚未填性別者點連結時，不可被導去 onboarding 而遺失 URL 上的 token
        meta: { title: '驗證信箱並設定密碼', skipGenderGate: true },
      },
    ],
  },
  {
    path: '/resend-verification',
    component: AuthLayout,
    children: [
      {
        path: '',
        name: 'ResendVerification',
        component: () => import('./views/ResendVerificationView.vue'),
        meta: { title: '重發驗證信', requiresGuest: true },
      },
    ],
  },
  {
    path: '/auth/google/callback',
    component: AuthLayout,
    children: [
      {
        path: '',
        name: 'GoogleCallback',
        component: () => import('./views/GoogleCallbackView.vue'),
        meta: { title: 'Google 登入中...', skipGenderGate: true },
        // 不加 requiresGuest：Google redirect 回來時不限登入狀態
      },
    ],
  },
]

export default routes
