import { describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  route: { path: '/' } as { path: string },
  useHead: vi.fn(),
}))

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => mocks.route,
  }
})

vi.mock('@unhead/vue', () => ({
  useHead: mocks.useHead,
}))

import { usePageSeo } from './usePageSeo'

describe('usePageSeo', () => {
  it('未帶入 title／description 時，使用預設站名與描述', () => {
    mocks.route.path = '/'

    usePageSeo()

    expect(mocks.useHead).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Kai Studio | 個人飲食健身紀錄',
        meta: expect.arrayContaining([
          {
            name: 'description',
            content: 'Kai Studio - 專屬於你的個人化數位整合平台，紀錄飲食、追蹤體態。',
          },
          { property: 'og:url', content: 'https://fatkai.idv.tw/' },
        ]),
        link: [{ rel: 'canonical', href: 'https://fatkai.idv.tw/' }],
      }),
    )
  })

  it('帶入 title／description 時組合站名後綴，並套用實際內容', () => {
    mocks.route.path = '/about'

    usePageSeo({ title: '關於', description: '關於頁描述' })

    expect(mocks.useHead).toHaveBeenCalledWith(
      expect.objectContaining({
        title: '關於 | Kai Studio',
        meta: expect.arrayContaining([
          { name: 'description', content: '關於頁描述' },
          { property: 'og:title', content: '關於 | Kai Studio' },
          { property: 'og:description', content: '關於頁描述' },
        ]),
      }),
    )
  })

  it('canonical／og:url 依目前路由路徑組出絕對網址，不固定指回首頁', () => {
    mocks.route.path = '/articles/42'

    usePageSeo({ title: '文章標題' })

    expect(mocks.useHead).toHaveBeenCalledWith(
      expect.objectContaining({
        link: [{ rel: 'canonical', href: 'https://fatkai.idv.tw/articles/42' }],
      }),
    )
  })
})
