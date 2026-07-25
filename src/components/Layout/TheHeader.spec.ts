import { mount } from '@vue/test-utils'
import { defineComponent, h, type PropType } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode, type MenuItem } from '@/core/types'
import TheHeader from './TheHeader.vue'

const mocks = vi.hoisted(() => ({
  isLoggedIn: false,
  activeModules: new Set<string>(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    get isLoggedIn(): boolean {
      return mocks.isLoggedIn
    },
    hasModule: (moduleCode: string): boolean => mocks.activeModules.has(moduleCode),
  }),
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

const HeaderMobileStub = defineComponent({
  name: 'HeaderMobile',
  props: {
    isOpen: {
      type: Boolean,
      required: true,
    },
    links: {
      type: Array as PropType<MenuItem[]>,
      required: true,
    },
  },
  emits: {
    toggle: (): boolean => true,
    close: (): boolean => true,
  },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h(
          'button',
          {
            'data-test': 'toggle',
            onClick: () => emit('toggle'),
          },
          'toggle',
        ),
        h(
          'button',
          {
            'data-test': 'close',
            onClick: () => emit('close'),
          },
          'close',
        ),
      ])
  },
})

function mountHeader(): ReturnType<typeof mount> {
  return mount(TheHeader, {
    global: {
      stubs: {
        BaseLogo: true,
        ThemeToggle: true,
        HeaderDesktop: HeaderDesktopStub,
        HeaderMobile: HeaderMobileStub,
      },
    },
  })
}

function desktopLinks(wrapper: ReturnType<typeof mount>): MenuItem[] {
  return wrapper.getComponent(HeaderDesktopStub).props('links') as MenuItem[]
}

function findGroup(links: MenuItem[], name: string): MenuItem | undefined {
  return links.find((link) => link.name === name)
}

describe('TheHeader', () => {
  beforeEach(() => {
    mocks.isLoggedIn = false
    mocks.activeModules.clear()
  })

  it('訪客只取得公開導覽連結', () => {
    const wrapper = mountHeader()

    expect(desktopLinks(wrapper).map((link) => link.path)).toEqual([
      '/',
      '/articles',
      '/guide',
      '/about',
    ])
  })

  it('登入後隱藏沒有任何可用子項目的群組', () => {
    mocks.isLoggedIn = true
    const links = desktopLinks(mountHeader())

    expect(links.map((link) => link.name)).toEqual(['首頁', '更多'])
  })

  it('分析採任一模組，紀錄功能則嚴格套用各自模組條件', () => {
    mocks.isLoggedIn = true
    mocks.activeModules.add(SystemModuleCode.DIET_LOG)
    let links = desktopLinks(mountHeader())

    expect(findGroup(links, '統計分析')?.children?.map((child) => child.path)).toEqual([
      '/analytics',
    ])
    expect(findGroup(links, '紀錄')).toBeUndefined()

    mocks.activeModules.add(SystemModuleCode.BODY_METRIC)
    mocks.activeModules.add(SystemModuleCode.FOOD_LIB)
    links = desktopLinks(mountHeader())

    expect(findGroup(links, '紀錄')?.children?.map((child) => child.path)).toEqual([
      '/diet-log',
      '/body-metric',
    ])
    expect(findGroup(links, '資料庫')?.children?.map((child) => child.path)).toEqual([
      '/food-library',
    ])
  })

  it('各模組開通後顯示對應資料庫、筆記、理財與健身入口', () => {
    mocks.isLoggedIn = true
    ;[
      SystemModuleCode.WORKOUT_LOG,
      SystemModuleCode.EXERCISE_LIB,
      SystemModuleCode.NOTE,
      SystemModuleCode.FINANCE,
    ].forEach((moduleCode) => mocks.activeModules.add(moduleCode))

    const links = desktopLinks(mountHeader())

    expect(findGroup(links, '紀錄')?.children?.map((child) => child.path)).toEqual(['/workout-log'])
    expect(findGroup(links, '資料庫')?.children?.map((child) => child.path)).toEqual([
      '/exercise-library',
    ])
    expect(findGroup(links, '筆記')?.children?.[0]?.path).toBe('/note')
    expect(findGroup(links, '理財')?.children?.[0]?.path).toBe('/finance')
  })

  it('手機版 toggle 與 close 事件正確更新開啟狀態', async () => {
    const wrapper = mountHeader()
    const mobile = wrapper.getComponent(HeaderMobileStub)

    expect(mobile.props('isOpen')).toBe(false)
    await wrapper.get('[data-test="toggle"]').trigger('click')
    expect(mobile.props('isOpen')).toBe(true)

    await wrapper.get('[data-test="close"]').trigger('click')
    expect(mobile.props('isOpen')).toBe(false)
  })
})
