import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('./views/LoginView.vue'),
    meta: { title: '登入頁面', requiresGuest: true },
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('./views/RegisterView.vue'),
    meta: { title: '註冊帳號', requiresGuest: true },
  },
  {
    path: '/verify',
    name: 'VerifyEmail',
    component: () => import('./views/VerifyEmailView.vue'),
    meta: { title: '信箱驗證', requiresGuest: true },
  },
  {
    path: '/resend-verification',
    name: 'ResendVerification',
    component: () => import('./views/ResendVerificationView.vue'),
    meta: { title: '重發驗證信', requiresGuest: true },
  },
]

export default routes
