import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { usePageSeo } from './usePageSeo'

/**
 * App 層級掛一次即可涵蓋全站：依目前路由 meta.title／meta.description 同步頁面標題與 SEO 標籤，
 * 各 feature 的 routes.ts 只需宣告 meta.title／meta.description，View 不必各自呼叫 usePageSeo()。
 * 若頁面需要動態內容（例如文章詳情依實際標題覆寫），可在該頁面另行呼叫 usePageSeo() 覆蓋此處預設值。
 *
 * usePageSeo() 只在此處呼叫「一次」（維持在 setup 同步情境內，inject() 才能正常運作）。
 * title／description 以 computed 包裝、讀取 route.meta，交由 unhead 內建的響應式機制在路由
 * 切換時自動更新——不可改用 watch() 在 callback 中重新呼叫 usePageSeo()／useRoute()／useHead()，
 * 那些 inject() 呼叫在非 setup 情境（watch callback 之後的非同步觸發）會失敗並拋出例外。
 */
export function useRouteSeoSync(): void {
  const route = useRoute()

  usePageSeo({
    title: computed(() => (typeof route.meta.title === 'string' ? route.meta.title : undefined)),
    description: computed(() =>
      typeof route.meta.description === 'string' ? route.meta.description : undefined,
    ),
  })
}
