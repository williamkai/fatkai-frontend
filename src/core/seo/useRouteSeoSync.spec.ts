import { defineComponent, reactive } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  route: { meta: {} as Record<string, unknown> },
  usePageSeo: vi.fn(),
}))

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => mocks.route,
  }
})

vi.mock('./usePageSeo', () => ({
  usePageSeo: mocks.usePageSeo,
}))

import { useRouteSeoSync } from './useRouteSeoSync'

// 換成 reactive proxy，讓測試對 mocks.route.meta 的賦值能被 computed 追蹤到。
mocks.route = reactive(mocks.route) as typeof mocks.route

const HostComponent = defineComponent({
  setup() {
    useRouteSeoSync()
    return () => null
  },
})

describe('useRouteSeoSync', () => {
  let wrapper: VueWrapper | null = null

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it('掛載時呼叫一次 usePageSeo，title／description 為依 route.meta 讀值的 computed', () => {
    mocks.route.meta = { title: '首頁', description: '首頁描述' }
    mocks.usePageSeo.mockClear()

    wrapper = mount(HostComponent)

    expect(mocks.usePageSeo).toHaveBeenCalledTimes(1)
    const options = mocks.usePageSeo.mock.calls[0]![0]
    expect(options.title.value).toBe('首頁')
    expect(options.description.value).toBe('首頁描述')
  })

  it('meta 缺少 title／description 時，computed 值為 undefined，交由 usePageSeo 套用預設值', () => {
    mocks.route.meta = {}
    mocks.usePageSeo.mockClear()

    wrapper = mount(HostComponent)

    const options = mocks.usePageSeo.mock.calls[0]![0]
    expect(options.title.value).toBeUndefined()
    expect(options.description.value).toBeUndefined()
  })

  it('route.meta 變動時，同一組 computed 的值會更新，且 usePageSeo 全程只呼叫一次', async () => {
    mocks.route.meta = { title: '首頁' }
    mocks.usePageSeo.mockClear()

    wrapper = mount(HostComponent)
    const options = mocks.usePageSeo.mock.calls[0]![0]
    expect(options.title.value).toBe('首頁')

    mocks.route.meta = { title: '關於', description: '關於描述' }
    await vi.waitFor(() => {
      expect(options.title.value).toBe('關於')
    })
    expect(options.description.value).toBe('關於描述')

    // usePageSeo 本身只在 setup 階段呼叫一次；後續更新交由 computed／unhead 內部響應式處理，
    // 不會再次呼叫 useRoute()／useHead()（避免離開 setup 情境後 inject() 失敗導致白屏）。
    expect(mocks.usePageSeo).toHaveBeenCalledTimes(1)
  })
})
