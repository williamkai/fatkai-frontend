import { describe, expect, it, beforeEach, vi } from 'vitest'
import { SystemModuleCode, type MenuItem } from '@/core/types'
import { useSiteFeatureMenu } from './useSiteFeatureMenu'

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

function findGroup(links: MenuItem[], name: string): MenuItem | undefined {
  return links.find((link) => link.name === name)
}

describe('useSiteFeatureMenu', () => {
  beforeEach(() => {
    mocks.isLoggedIn = false
    mocks.activeModules.clear()
  })

  it('訪客只取得公開導覽連結', () => {
    const links = useSiteFeatureMenu().value

    expect(links.map((link) => link.path)).toEqual(['/', '/articles', '/guide', '/about'])
  })

  it('登入後隱藏沒有任何可用子項目的群組（理財不設模組門檻，Local-Only 一律顯示）', () => {
    mocks.isLoggedIn = true
    const links = useSiteFeatureMenu().value

    expect(links.map((link) => link.name)).toEqual(['功能', '更多', '理財'])
    expect(findGroup(links, '功能')).toMatchObject({ path: '/hub' })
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
    expect(findGroup(links, '筆記')?.children?.[0]?.path).toBe('/note')
    expect(findGroup(links, '理財')?.children?.[0]?.path).toBe('/finance')
  })
})
