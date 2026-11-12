import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, type PropType } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminLayout from './AdminLayout.vue'

interface AdminUser {
  username: string
}

const mocks = vi.hoisted(() => ({
  user: { username: 'kai' } as AdminUser | null,
  logout: vi.fn(),
  shopEnabled: true,
}))

vi.mock('@/config/featureFlags', () => ({ isShopEnabled: () => mocks.shopEnabled }))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    get user(): AdminUser | null {
      return mocks.user
    },
    get avatarText(): string {
      return mocks.user?.username.charAt(0).toUpperCase() ?? ''
    },
    roleName: '系統管理員',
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

function mountLayout(): ReturnType<typeof mount> {
  return mount(AdminLayout, {
    global: {
      stubs: {
        RouterLink: RouterLinkStub,
        RouterView: defineComponent({
          setup() {
            return () => h('div', { 'data-test': 'admin-route-view' })
          },
        }),
        ThemeToggle: true,
      },
    },
  })
}

describe('AdminLayout', () => {
  beforeEach(() => {
    mocks.user = { username: 'kai' }
    mocks.logout.mockReset()
    mocks.shopEnabled = true
  })

  it('Shop 開啟時訂單管理緊接商品管理，關閉時兩者均不顯示', () => {
    const wrapper = mountLayout()
    const paths = wrapper.findAll('nav a').map((link) => link.attributes('href'))
    expect(paths[paths.indexOf('/admin/shop') + 1]).toBe('/admin/shop-orders')
    expect(wrapper.get('a[href="/admin/shop-orders"]').text()).toContain('訂單管理')
    mocks.shopEnabled = false
    const disabled = mountLayout()
    expect(disabled.find('a[href="/admin/shop"]').exists()).toBe(false)
    expect(disabled.find('a[href="/admin/shop-orders"]').exists()).toBe(false)
    expect(disabled.find('a[href="/admin/users"]').exists()).toBe(true)
  })

  it('顯示管理員身分、完整後台導覽與子頁內容', () => {
    const wrapper = mountLayout()
    const paths = [
      '/admin/users',
      '/admin/modules',
      '/admin/roles',
      '/admin/files',
      '/admin/notes/pending',
      '/admin/foods',
      '/admin/exercises',
      '/admin/test-email',
      '/',
    ]

    paths.forEach((path) => expect(wrapper.find(`a[href="${path}"]`).exists()).toBe(true))
    expect(wrapper.text()).toContain('kai')
    expect(wrapper.text()).toContain('系統管理員')
    expect(wrapper.text()).not.toContain('SYSTEM ONLINE')
    expect(wrapper.find('[data-test="admin-route-view"]').exists()).toBe(true)
  })

  it('手機開關按鈕同步側欄與可存取展開狀態', async () => {
    const wrapper = mountLayout()
    const openButton = wrapper.get('button[aria-label="開啟後台導覽"]')

    expect(openButton.attributes('aria-controls')).toBe('admin-sidebar')
    expect(openButton.attributes('aria-expanded')).toBe('false')
    expect(wrapper.get('#admin-sidebar').classes()).not.toContain('translate-x-0')

    await openButton.trigger('click')

    expect(openButton.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('#admin-sidebar').classes()).toContain('translate-x-0')
    expect(wrapper.find('.app-z-admin-backdrop').exists()).toBe(true)

    await wrapper.get('button[aria-label="關閉後台導覽"]').trigger('click')
    expect(openButton.attributes('aria-expanded')).toBe('false')
  })

  it('點擊遮罩或導覽連結會關閉手機側欄', async () => {
    const wrapper = mountLayout()
    const openButton = wrapper.get('button[aria-label="開啟後台導覽"]')

    await openButton.trigger('click')
    await wrapper.get('.app-z-admin-backdrop').trigger('click')
    expect(openButton.attributes('aria-expanded')).toBe('false')

    await openButton.trigger('click')
    await wrapper.get('a[href="/admin/users"]').trigger('click')
    expect(openButton.attributes('aria-expanded')).toBe('false')
  })

  it('安全登出按鈕呼叫既有登出流程', async () => {
    const wrapper = mountLayout()
    const logoutButton = wrapper
      .findAll('button[type="button"]')
      .find((button) => button.text().trim() === '安全登出')

    expect(logoutButton).toBeDefined()
    await logoutButton?.trigger('click')
    await flushPromises()

    expect(mocks.logout).toHaveBeenCalledTimes(1)
  })
})
