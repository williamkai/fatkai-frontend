// features/_template/index.ts

// 1. 導出 View 供路由使用
export { default as AdminModuleView } from './views/AdminModuleView.vue'
export { default as AdminRoleView } from './views/AdminRoleView.vue'
export { default as AdminUserView } from './views/AdminUserView.vue'

// 2. 導出 Composable 供其他功能調用（如果需要的話）
export * from './composables'

// 3. 導出型別
export * from './types'

// 4. 導出組件
export * from './components'
