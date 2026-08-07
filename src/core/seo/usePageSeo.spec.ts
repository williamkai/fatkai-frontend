import { computed, ref } from 'vue'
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
    mocks.useHead.mockClear()

    usePageSeo()

    const input = mocks.useHead.mock.calls[0]![0]
    expect(input.title.value).toBe('Kai Studio | 個人飲食健身紀錄')
    expect(input.meta).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'description',
          content: expect.objectContaining({
            value: 'Kai Studio - 專屬於你的個人化數位整合平台，紀錄飲食、追蹤體態。',
          }),
        }),
        expect.objectContaining({
          property: 'og:url',
          content: expect.objectContaining({ value: 'https://fatkai.idv.tw/' }),
        }),
      ]),
    )
    expect(input.link[0].href.value).toBe('https://fatkai.idv.tw/')
  })

  it('帶入 title／description 時組合站名後綴，並套用實際內容', () => {
    mocks.route.path = '/about'
    mocks.useHead.mockClear()

    usePageSeo({ title: '關於', description: '關於頁描述' })

    const input = mocks.useHead.mock.calls[0]![0]
    expect(input.title.value).toBe('關於 | Kai Studio')
    expect(input.meta).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'description',
          content: expect.objectContaining({ value: '關於頁描述' }),
        }),
        expect.objectContaining({
          property: 'og:title',
          content: expect.objectContaining({ value: '關於 | Kai Studio' }),
        }),
        expect.objectContaining({
          property: 'og:description',
          content: expect.objectContaining({ value: '關於頁描述' }),
        }),
      ]),
    )
  })

  it('canonical／og:url 依目前路由路徑組出絕對網址，不固定指回首頁', () => {
    mocks.route.path = '/articles/42'
    mocks.useHead.mockClear()

    usePageSeo({ title: '文章標題' })

    const input = mocks.useHead.mock.calls[0]![0]
    expect(input.link[0].href.value).toBe('https://fatkai.idv.tw/articles/42')
  })

  it('title／description 傳入 ref 時，值變動會反映在 computed 上（unhead 據此追蹤更新）', () => {
    mocks.route.path = '/'
    mocks.useHead.mockClear()

    const title = ref<string | undefined>('首頁')
    const description = ref<string | undefined>('首頁描述')

    usePageSeo({
      title: computed(() => title.value),
      description: computed(() => description.value),
    })

    const input = mocks.useHead.mock.calls[0]![0]
    expect(input.title.value).toBe('首頁 | Kai Studio')

    title.value = '關於'
    description.value = '關於描述'

    expect(input.title.value).toBe('關於 | Kai Studio')
  })
})
