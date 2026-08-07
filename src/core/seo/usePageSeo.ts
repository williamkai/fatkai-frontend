import { useHead } from '@unhead/vue'
import { useRoute } from 'vue-router'

const SITE_NAME = 'Kai Studio'
const SITE_URL = 'https://fatkai.idv.tw'
const DEFAULT_DESCRIPTION = 'Kai Studio - 專屬於你的個人化數位整合平台，紀錄飲食、追蹤體態。'

export interface PageSeoOptions {
  title?: string
  description?: string
}

/**
 * canonical／og:url 以目前路由路徑組出絕對網址，而非固定指向首頁，
 * 避免所有子頁面的 canonical 都指回首頁導致其餘頁面被視為重複內容而不被索引。
 */
export function usePageSeo(options: PageSeoOptions = {}): void {
  const route = useRoute()

  const title = options.title
    ? `${options.title} | ${SITE_NAME}`
    : `${SITE_NAME} | 個人飲食健身紀錄`

  const description = options.description ?? DEFAULT_DESCRIPTION
  const url = `${SITE_URL}${route.path}`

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
        content: `${SITE_URL}/og-image.png`,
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
