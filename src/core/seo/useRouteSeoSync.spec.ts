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

// 換成 reactive proxy，讓測試對 mocks.route.meta 的賦值能觸發元件內的 watch。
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
    // 每個測試的元件都會對共用的 mocks.route 掛上 watch；不卸載會讓下個測試的賦值
    // 同時觸發前一個測試殘留的 watcher，導致呼叫次數多算。
    wrapper?.unmount()
    wrapper = null
  })

  it('掛載時立即依目前 route.meta 呼叫 usePageSeo', () => {
    mocks.route.meta = { title: '首頁', description: '首頁描述' }
    mocks.usePageSeo.mockClear()

    wrapper = mount(HostComponent)

    expect(mocks.usePageSeo).toHaveBeenCalledWith({ title: '首頁', description: '首頁描述' })
  })

  it('meta 缺少 title／description 時傳入 undefined，交由 usePageSeo 套用預設值', () => {
    mocks.route.meta = {}
    mocks.usePageSeo.mockClear()

    wrapper = mount(HostComponent)

    expect(mocks.usePageSeo).toHaveBeenCalledWith({ title: undefined, description: undefined })
  })

  it('route.meta 變動時重新呼叫 usePageSeo', async () => {
    mocks.route.meta = { title: '首頁' }
    mocks.usePageSeo.mockClear()

    wrapper = mount(HostComponent)
    expect(mocks.usePageSeo).toHaveBeenCalledTimes(1)

    mocks.route.meta = { title: '關於', description: '關於描述' }
    await vi.waitFor(() => {
      expect(mocks.usePageSeo).toHaveBeenCalledTimes(2)
    })
    expect(mocks.usePageSeo).toHaveBeenLastCalledWith({ title: '關於', description: '關於描述' })
  })
})
