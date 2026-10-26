import { mount, RouterLinkStub } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import HomeHub from './HomeHub.vue'
import { createMenuTestRouter } from '@/router/test/menuTestRouter'

const menuTestRouter = createMenuTestRouter()

const GuideLinkStub = defineComponent({
  name: 'GuideLink',
  props: { type: { type: String, required: true }, fallback: { type: null, default: null } },
  template: '<a><slot /></a>',
})

const mocks = vi.hoisted(() => ({
  isLoggedIn: false,
  activeModules: new Set<string>(),
  displayName: '凱',
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    get isLoggedIn(): boolean {
      return mocks.isLoggedIn
    },
    get displayName(): string {
      return mocks.displayName
    },
    hasModule: (moduleCode: string): boolean => mocks.activeModules.has(moduleCode),
  }),
}))

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return { ...actual, useRouter: () => menuTestRouter }
})

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: { value: false } }),
}))

function mountHub() {
  return mount(HomeHub, {
    global: { stubs: { RouterLink: RouterLinkStub, GuideLink: GuideLinkStub } },
  })
}

describe('HomeHub', () => {
  beforeEach(() => {
    mocks.isLoggedIn = false
    mocks.activeModules.clear()
  })

  it('訪客看到未分組的公開連結卡片', () => {
    const wrapper = mountHub()
    const targets = wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))

    expect(targets).toEqual(['/articles', '/about'])
    // 使用指南改走 GuideLink：先查總覽導覽文章，失敗才退回 /guide
    const guideLink = wrapper.findComponent({ name: 'GuideLink' })
    expect(guideLink.props('type')).toBe('OVERVIEW')
    expect(guideLink.props('fallback')).toBe('/guide')
  })

  it('登入後依已開通模組分組顯示卡片，並附上桌機專用的歡迎詞（lg 以上取代重複的導覽按鈕）', () => {
    mocks.isLoggedIn = true
    mocks.activeModules.add(SystemModuleCode.NOTE)
    const wrapper = mountHub()

    expect(wrapper.text()).toContain('筆記')
    expect(wrapper.text()).toContain('我的筆記')
    expect(wrapper.text()).toContain('歡迎回來，凱')
    const targets = wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))
    expect(targets).toContain('/note')
  })

  it('多個分組時預設只顯示第一個分頁的卡片，點其他分頁按鈕才切換顯示', async () => {
    mocks.isLoggedIn = true
    mocks.activeModules.add(SystemModuleCode.NOTE)
    mocks.activeModules.add(SystemModuleCode.FINANCE)
    const wrapper = mountHub()

    expect(wrapper.text()).toContain('我的筆記')
    expect(wrapper.text()).not.toContain('記帳理財')

    const financeTab = wrapper.findAll('button').find((btn) => btn.text() === '理財')
    if (!financeTab) throw new Error('找不到「理財」分頁按鈕')
    await financeTab.trigger('click')

    expect(wrapper.text()).toContain('記帳理財')
    expect(wrapper.text()).not.toContain('我的筆記')
  })
})
