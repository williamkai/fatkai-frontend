import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, type PropType } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MenuItem } from '@/core/types'
import HeaderMobile from './HeaderMobile.vue'

interface HeaderUser {
  username: string
}

const mocks = vi.hoisted(() => ({
  user: null as HeaderUser | null,
  isAdmin: false,
  logout: vi.fn(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    get user(): HeaderUser | null {
      return mocks.user
    },
    get isAdmin(): boolean {
      return mocks.isAdmin
    },
  }),
}))

vi.mock('@/features/auth/composables/useAuth', () => ({
  useAuth: () => ({ logout: mocks.logout }),
}))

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

const links: MenuItem[] = [
  { name: '首頁', path: '/' },
  {
    name: '紀錄',
    children: [{ name: '飲食紀錄', path: '/diet-log' }],
  },
]

function mountHeader(isOpen = false): ReturnType<typeof mount> {
  return mount(HeaderMobile, {
    props: { isOpen, links },
    global: {
      stubs: {
        RouterLink: RouterLinkStub,
      },
    },
  })
}

describe('HeaderMobile', () => {
  beforeEach(() => {
    mocks.user = null
    mocks.isAdmin = false
    mocks.logout.mockReset()
  })

  it('回報選單切換並同步可存取的展開狀態', async () => {
    const wrapper = mountHeader()
    const toggle = wrapper.get('button[aria-controls="mobile-site-menu"]')
    const menu = wrapper.get('#mobile-site-menu')

    expect(toggle.attributes('aria-label')).toBe('開啟導覽選單')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(menu.attributes('aria-hidden')).toBe('true')

    await toggle.trigger('click')
    expect(wrapper.emitted('toggle')).toHaveLength(1)

    await wrapper.setProps({ isOpen: true })
    expect(toggle.attributes('aria-label')).toBe('關閉導覽選單')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(menu.attributes('aria-hidden')).toBe('false')
  })

  it('訪客可看到登入入口，點選導覽連結會要求關閉選單', async () => {
    const wrapper = mountHeader(true)

    expect(wrapper.get('a[href="/login"]').text()).toContain('登入/註冊')
    await wrapper.get('a[href="/diet-log"]').trigger('click')

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('登入者顯示帳戶功能，管理員才有後台入口', () => {
    mocks.user = { username: 'kai' }
    let wrapper = mountHeader(true)

    expect(wrapper.get('a[href="/user/profile"]').text()).toContain('帳戶設定')
    expect(wrapper.find('a[href="/admin"]').exists()).toBe(false)

    mocks.isAdmin = true
    wrapper = mountHeader(true)
    expect(wrapper.get('a[href="/admin"]').text()).toContain('後台管理')
  })

  it('登出前先要求關閉選單再呼叫登出流程', async () => {
    mocks.user = { username: 'kai' }
    const wrapper = mountHeader(true)
    const logoutButton = wrapper
      .findAll('button[type="button"]')
      .find((button) => button.text().trim() === '登出')

    expect(logoutButton).toBeDefined()
    await logoutButton?.trigger('click')
    await flushPromises()

    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(mocks.logout).toHaveBeenCalledTimes(1)
  })
})
