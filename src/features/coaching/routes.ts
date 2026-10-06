import { SystemModuleCode } from '@/core/types'
import type { RouteRecordRaw } from 'vue-router'

/** /coaching 學員端只需登入，不要求任何教練 Module（ADR-0011）；教練操作依 Module 在頁內顯示 */
const routes: RouteRecordRaw[] = [
  {
    path: 'coaching',
    name: 'Coaching',
    component: () => import('./views/CoachingHomeView.vue'),
    meta: { title: '教練中心', requiresAuth: true },
  },
  // 教練端：模板庫（使用動作庫選動作，故另需 EXERCISE_LIB）
  {
    path: 'coaching/templates',
    name: 'CoachingTemplates',
    component: () => import('./views/CoachingTemplatesView.vue'),
    meta: {
      title: '課表模板庫',
      requiresAuth: true,
      requiredModulesAll: [SystemModuleCode.FITNESS_COACHING, SystemModuleCode.EXERCISE_LIB],
    },
  },
  // 教練端：學員頁需教練 Module；其中「訓練紀錄」分頁另需 WORKOUT_LOG（頁內判斷），學員 id 由後端依關係決定
  {
    path: 'coaching/students/:relationshipId',
    name: 'CoachingStudent',
    component: () => import('./views/CoachingStudentView.vue'),
    meta: {
      title: '學員訓練管理',
      requiresAuth: true,
      requiredModule: SystemModuleCode.FITNESS_COACHING,
    },
  },
]

export default routes

/**
 * 接受教練邀請：token 放在 URL fragment（`#tk=`），不掛 MainLayout。
 * 不加 requiresAuth：未登入時由頁面引導登入（全站登入完成後固定導向首頁，登入後再由
 * redirectAfterAuthLogin 依暫存 token 導回此頁）；兩個 skip 旗標避免被引導精靈擋掉。
 */
export const coachingJoinRoutes: RouteRecordRaw[] = [
  {
    path: '/coaching/join',
    name: 'CoachingJoin',
    component: () => import('./views/CoachingJoinView.vue'),
    meta: {
      title: '教練邀請',
      skipGenderGate: true,
      skipSyncPreferenceGate: true,
    },
  },
]
