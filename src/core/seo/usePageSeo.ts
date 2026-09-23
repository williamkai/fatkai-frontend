import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useHead } from '@unhead/vue'
import { useRoute } from 'vue-router'

const SITE_NAME = 'Kai Studio'
const SITE_URL = 'https://fatkai.idv.tw'
const DEFAULT_DESCRIPTION = 'Kai Studio - 專屬於你的個人化數位整合平台，紀錄飲食、追蹤體態。'

export interface PageSeoOptions {
  title?: MaybeRefOrGetter<string | undefined>
  description?: MaybeRefOrGetter<string | undefined>
}

/**
 * canonical／og:url 以目前路由路徑組出絕對網址，而非固定指向首頁，
 * 避免所有子頁面的 canonical 都指回首頁導致其餘頁面被視為重複內容而不被索引。
 *
 * title／description 接受 ref 或 getter：呼叫端（如 useRouteSeoSync）只需在 setup 階段
 * 呼叫一次本函式，後續路由切換由 unhead 內建的響應式追蹤處理。切勿在 watch callback 內
 * 重新呼叫本函式或 useRoute()／useHead()——那時已離開元件 setup 情境，inject() 會失敗
 * （回傳 undefined 並觸發 render effect 例外，導致白屏）。
 */
export function usePageSeo(options: PageSeoOptions = {}): void {
  const route = useRoute()

  const title = computed(() => {
    const rawTitle = toValue(options.title)
    return rawTitle ? `${rawTitle} | ${SITE_NAME}` : `${SITE_NAME} | 個人飲食健身紀錄`
  })

  const description = computed(() => toValue(options.description) ?? DEFAULT_DESCRIPTION)
  const url = computed(() => `${SITE_URL}${route.path}`)

  useHead({
    title,

    meta: [
      {
        name: 'description',
        content: description,
      },

      {
        property: 'og:type',
        content: 'website',
      },

      {
        property: 'og:title',
        content: title,
      },

      {
        property: 'og:description',
        content: description,
      },

      {
        property: 'og:url',
        content: url,
      },

      {
        property: 'og:image',
        content: `${SITE_URL}/og-image.jpg`,
      },
    ],

    link: [
      {
        rel: 'canonical',
        href: url,
      },
    ],
  })
}
