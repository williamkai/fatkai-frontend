import BlankLayout from '@/layouts/BlankLayout.vue'
import type { RouteRecordRaw } from 'vue-router'

/**
 * 頂層路由：不經 MainLayout，避免顯示站內 TheHeader。
 * meta.skipGenderGate 供日後「無性別強制導向」守衛略過本路徑。
 */
const routes: RouteRecordRaw[] = [
  {
    path: '/welcome-profile',
    component: BlankLayout,
    meta: {
      requiresAuth: true,
      title: '初次設定',
    },
    children: [
      {
        path: '',
        redirect: { name: 'OnboardingIntro' },
      },
      {
        path: 'intro',
        name: 'OnboardingIntro',
        component: () => import('./views/OnboardingIntroView.vue'),
        meta: {
          title: '歡迎使用',
          skipGenderGate: true,
        },
      },
      {
        path: 'profile',
        name: 'OnboardingProfile',
        component: () => import('./views/OnboardingProfileWizardView.vue'),
        meta: {
          title: '基本資料',
          skipGenderGate: true,
        },
      },
      {
        path: 'body',
        name: 'OnboardingBody',
        component: () => import('./views/OnboardingBodyView.vue'),
        meta: {
          title: '體態設定',
          skipGenderGate: true,
        },
      },
      {
        path: 'sync-preference',
        name: 'OnboardingSyncPreference',
        component: () => import('./views/OnboardingSyncPreferenceView.vue'),
        meta: {
          title: '同步設定',
          skipGenderGate: true,
          skipSyncPreferenceGate: true,
        },
      },
    ],
  },
]

export default routes
