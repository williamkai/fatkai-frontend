import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'users', // 這裡不用 /admin
    name: 'admin-users',
    component: () => import('./views/AdminUserView.vue'),
    meta: { title: '用戶管理' },
  },
  {
    path: 'modules',
    name: 'admin-modules',
    component: () => import('./views/AdminModuleView.vue'),
    meta: { title: '模組管理' },
  },
  {
    path: 'roles',
    name: 'admin-roles',
    component: () => import('./views/AdminRoleView.vue'),
    meta: { title: '角色管理' },
  },
  // 如果未來要加後台首頁
  // { path: '', name: 'admin-dashboard', component: () => import('./views/AdminDashboard.vue'), meta: { title: '後台首頁' } }
]

export default routes
