import { mount } from '@vue/test-utils'
import { defineComponent, h, type PropType } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MenuItem } from '@/config/navigation/types'
import TheHeader from './TheHeader.vue'
import { createMenuTestRouter } from '@/router/test/menuTestRouter'

const menuTestRouter = createMenuTestRouter()

const mocks = vi.hoisted(() => ({
  isLoggedIn: false,
  user: null as { username: string } | null,
  activeModules: new Set<string>(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    get isLoggedIn(): boolean {
      return mocks.isLoggedIn
    },
    get user(): { username: string } | null {
      return mocks.user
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

const HeaderDesktopStub = defineComponent({
  name: 'HeaderDesktop',
  props: {
    links: {
      type: Array as PropType<MenuItem[]>,
      required: true,
    },
  },
  setup() {
    return () => h('div', { 'data-test': 'desktop-header' })
  },
})

const RouterLinkStub = defineComponent({
  name: 'RouterLink',
  props: {
    to: {
      type: [String, Object] as PropType<string | Record<string, unknown>>,
      required: true,
    },
  },
  setup(props, { attrs, slots }) {
    return () => h('a', { ...attrs, href: String(props.to) }, slots.default?.())
  },
})

function mountHeader(): ReturnType<typeof mount> {
  return mount(TheHeader, {
    global: {
      stubs: {
        BaseLogo: true,
        ThemeToggle: true,
        HeaderDesktop: HeaderDesktopStub,
        RouterLink: RouterLinkStub,
        ElIcon: true,
      },
    },
  })
}

function desktopLinks(wrapper: ReturnType<typeof mount>): MenuItem[] {
  return wrapper.getComponent(HeaderDesktopStub).props('links') as MenuItem[]
}

describe('TheHeader', () => {
  beforeEach(() => {
    mocks.isLoggedIn = false
    mocks.user = null
    mocks.activeModules.clear()
  })

  it('訪客只取得公開導覽連結，且不顯示設定捷徑', () => {
    const wrapper = mountHeader()

    expect(desktopLinks(wrapper).map((link) => link.path)).toEqual([
      '/',
      '/articles',
      '/guide',
      '/about',
    ])
    expect(wrapper.find('a[href="/user/profile"]').exists()).toBe(false)
  })

  it('登入後顯示設定捷徑，連到帳戶設定頁', () => {
    mocks.isLoggedIn = true
    mocks.user = { username: 'kai' }
    const wrapper = mountHeader()

    expect(wrapper.get('a[href="/user/profile"]').attributes('aria-label')).toBe('帳戶設定')
  })
})
