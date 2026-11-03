import { describe, expect, it, beforeEach, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import type { MenuItem } from '@/config/navigation/types'
import { useSiteFeatureMenu } from './useSiteFeatureMenu'
import { createMenuTestRouter } from '@/router/test/menuTestRouter'
import { useHomeHubSections } from '@/features/home/composables/useHomeHubSections'

const menuTestRouter = createMenuTestRouter()

const mocks = vi.hoisted(() => ({
  isLoggedIn: false,
  activeModules: new Set<string>(),
  isPwaStandalone: false,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    get isLoggedIn(): boolean {
      return mocks.isLoggedIn
    },
    hasModule: (moduleCode: string): boolean => mocks.activeModules.has(moduleCode),
  }),
}))

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return { ...actual, useRouter: () => menuTestRouter }
})

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: { value: mocks.isPwaStandalone } }),
}))

function findGroup(links: MenuItem[], name: string): MenuItem | undefined {
  return links.find((link) => link.name === name)
}

describe('useSiteFeatureMenu', () => {
  beforeEach(() => {
    mocks.isLoggedIn = false
    mocks.activeModules.clear()
    mocks.isPwaStandalone = false
  })

  it('訪客只取得公開導覽連結', () => {
    const links = useSiteFeatureMenu().value

    expect(links.map((link) => link.path)).toEqual(['/', '/articles', '/guide', '/about'])
    expect(links.map((link) => link.path)).not.toContain('/restaurant')
  })

  it('沒有模組的一般帳號可在功能中心看到餐廳入口（L1）', () => {
    mocks.isLoggedIn = true
    const { groups } = useHomeHubSections(useSiteFeatureMenu())
    expect(groups.value.find((group) => group.name === '餐廳')?.children).toMatchObject([
      { name: '餐廳點餐', path: '/restaurant' },
      { name: '我的購物車', path: '/restaurant/carts' },
    ])
  })

  it('登入後隱藏沒有任何可用子項目的群組（一般瀏覽器分頁沒有理財權限就不顯示理財入口）', () => {
    mocks.isLoggedIn = true
    const links = useSiteFeatureMenu().value

    // 「公開文章」不需模組權限，併入筆記群組後即使沒開通 NOTE 模組也會顯示。
    expect(links.map((link) => link.name)).toEqual(['更多', '筆記/文章', '餐廳'])
    expect(findGroup(links, '筆記/文章')).toMatchObject({
      children: [{ name: '公開文章', path: '/articles' }],
    })
    expect(findGroup(links, '理財')).toBeUndefined()
    expect(findGroup(links, '餐廳')).toMatchObject({
      children: [
        { name: '餐廳點餐', path: '/restaurant' },
        { name: '我的購物車', path: '/restaurant/carts' },
      ],
    })
  })

  it('PWA standalone 裝置即使沒有理財權限，理財入口一律顯示（Local-Only 模式）', () => {
    mocks.isLoggedIn = true
    mocks.isPwaStandalone = true
    const links = useSiteFeatureMenu().value

    expect(findGroup(links, '理財')).toMatchObject({
      children: [{ name: '記帳理財', path: '/finance' }],
    })
  })

  it('分析採任一模組，紀錄功能則嚴格套用各自模組條件', () => {
    mocks.isLoggedIn = true
    mocks.activeModules.add(SystemModuleCode.DIET_LOG)
    let links = useSiteFeatureMenu().value

    expect(findGroup(links, '統計分析')?.children?.map((child) => child.path)).toEqual([
      '/analytics',
    ])
    expect(findGroup(links, '紀錄')).toBeUndefined()

    mocks.activeModules.add(SystemModuleCode.BODY_METRIC)
    mocks.activeModules.add(SystemModuleCode.FOOD_LIB)
    links = useSiteFeatureMenu().value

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

    const links = useSiteFeatureMenu().value

    expect(findGroup(links, '紀錄')?.children?.map((child) => child.path)).toEqual(['/workout-log'])
    expect(findGroup(links, '資料庫')?.children?.map((child) => child.path)).toEqual([
      '/exercise-library',
    ])
    expect(findGroup(links, '筆記/文章')?.children?.[0]?.path).toBe('/note')
    expect(findGroup(links, '理財')?.children?.[0]?.path).toBe('/finance')
  })
})
