import { watch } from 'vue'
import { useRoute } from 'vue-router'
import { usePageSeo } from './usePageSeo'

/**
 * App 層級掛一次即可涵蓋全站：依目前路由 meta.title／meta.description 同步頁面標題與 SEO 標籤，
 * 各 feature 的 routes.ts 只需宣告 meta.title／meta.description，View 不必各自呼叫 usePageSeo()。
 * 若頁面需要動態內容（例如文章詳情依實際標題覆寫），可在該頁面另行呼叫 usePageSeo() 覆蓋此處預設值。
 */
export function useRouteSeoSync(): void {
  const route = useRoute()

  watch(
    () => route.meta,
    (meta) => {
      usePageSeo({
        title: typeof meta.title === 'string' ? meta.title : undefined,
        description: typeof meta.description === 'string' ? meta.description : undefined,
      })
    },
    { immediate: true },
  )
}
