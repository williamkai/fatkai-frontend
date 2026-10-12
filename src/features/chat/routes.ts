import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/chat',
    name: 'ChatRoomList',
    component: () => import('./views/ChatRoomListView.vue'),
    meta: { title: '聊天室', requiresAuth: true },
  },
  {
    path: '/chat/:roomId',
    name: 'ChatRoomDetail',
    component: () => import('./views/ChatRoomRouteView.vue'),
    meta: { title: '聊天室', requiresAuth: true },
  },
]

export default routes
