import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, type PropType } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MenuItem } from '@/config/navigation/types'
import HeaderDesktop from './HeaderDesktop.vue'

interface HeaderUser {
  username: string
}

const mocks = vi.hoisted(() => ({
  user: null as HeaderUser | null,
  isAdmin: false,
  avatarText: 'K',
  logout: vi.fn(),
  push: vi.fn(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    get user(): HeaderUser | null {
      return mocks.user
    },
    get isAdmin(): boolean {
      return mocks.isAdmin
    },
    get avatarText(): string {
      return mocks.avatarText
    },
  }),
}))

vi.mock('@/features/auth/composables/useAuth', () => ({
  useAuth: () => ({ logout: mocks.logout }),
}))

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRouter: () => ({ push: mocks.push }),
  }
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

const ElDropdownStub = defineComponent({
  name: 'ElDropdown',
  props: {
    trigger: {
      type: String,
      required: true,
    },
  },
  emits: {
    command: (command: string | number | object): boolean => command !== undefined,
  },
  setup(_, { slots }) {
    return () => h('div', { 'data-test': 'dropdown' }, [slots.default?.(), slots.dropdown?.()])
  },
})

const simpleStub = defineComponent({
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const links: MenuItem[] = [
  { name: '首頁', path: '/' },
  {
    name: '紀錄',
    children: [{ name: '飲食紀錄', path: '/diet-log' }],
  },
]

function mountHeader(): ReturnType<typeof mount> {
  return mount(HeaderDesktop, {
    props: { links },
    global: {
      stubs: {
        RouterLink: RouterLinkStub,
        ElDropdown: ElDropdownStub,
        ElDropdownMenu: simpleStub,
        ElDropdownItem: simpleStub,
        ElIcon: simpleStub,
      },
    },
  })
}

describe('HeaderDesktop', () => {
  beforeEach(() => {
    mocks.user = null
    mocks.isAdmin = false
    mocks.logout.mockReset()
    mocks.push.mockReset()
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    })
  })

  it('訪客顯示公開連結與登入入口', () => {
    const wrapper = mountHeader()

    expect(wrapper.get('a[href="/"]').text()).toBe('首頁')
    expect(wrapper.get('a[href="/login"]').text()).toContain('登入/註冊')
    expect(wrapper.find('[data-test="dropdown"]').exists()).toBe(false)
  })

  it('登入後顯示鍵盤可聚焦的群組與具名稱的帳戶按鈕', () => {
    mocks.user = { username: 'kai' }
    const wrapper = mountHeader()

    const recordButton = wrapper.findAll('button').find((button) => button.text().includes('紀錄'))
    expect(recordButton?.attributes('type')).toBe('button')
    expect(wrapper.get('button[aria-label="開啟帳戶選單"]').attributes('type')).toBe('button')
    expect(wrapper.get('a[href="/diet-log"]').text()).toBe('飲食紀錄')
  })

  it('依指令前往帳戶、限制非管理員後台並執行登出', async () => {
    mocks.user = { username: 'kai' }
    const wrapper = mountHeader()
    const dropdowns = wrapper.findAllComponents(ElDropdownStub)
    const accountDropdown = dropdowns[dropdowns.length - 1]

    accountDropdown?.vm.$emit('command', 'profile')
    await flushPromises()
    expect(mocks.push).toHaveBeenCalledWith('/user/profile')

    accountDropdown?.vm.$emit('command', 'admin')
    accountDropdown?.vm.$emit('command', { unexpected: true })
    await flushPromises()
    expect(mocks.push).not.toHaveBeenCalledWith('/admin')

    mocks.isAdmin = true
    accountDropdown?.vm.$emit('command', 'admin')
    accountDropdown?.vm.$emit('command', 'logout')
    await flushPromises()

    expect(mocks.push).toHaveBeenCalledWith('/admin')
    expect(mocks.logout).toHaveBeenCalledTimes(1)
  })

  it('粗略指標裝置使用 click，其餘裝置使用 hover', () => {
    mocks.user = { username: 'kai' }
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockReturnValue({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    })
    const touchWrapper = mountHeader()
    expect(touchWrapper.getComponent(ElDropdownStub).props('trigger')).toBe('click')

    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    })
    const pointerWrapper = mountHeader()
    expect(pointerWrapper.getComponent(ElDropdownStub).props('trigger')).toBe('hover')
  })

  it('輸入裝置於掛載後變更時，透過 matchMedia change 事件即時更新 trigger', async () => {
    mocks.user = { username: 'kai' }
    let changeHandler: ((event: { matches: boolean }) => void) | undefined
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(
          (_event: string, handler: (event: { matches: boolean }) => void) => {
            changeHandler = handler
          },
        ),
        removeEventListener: vi.fn(),
      }),
    })

    const wrapper = mountHeader()
    expect(wrapper.getComponent(ElDropdownStub).props('trigger')).toBe('hover')

    changeHandler?.({ matches: true })
    await flushPromises()

    expect(wrapper.getComponent(ElDropdownStub).props('trigger')).toBe('click')
  })
})
