// features/_template/index.ts

// 1. 導出 View 供路由使用
export { default as FoodLibraryView } from './views/FoodLibraryView.vue'

// 2. 導出 Composable 供其他功能調用（如果需要的話）
export * from './composables/useFoodLibrary'

// 3. 導出型別
export * from './types'
