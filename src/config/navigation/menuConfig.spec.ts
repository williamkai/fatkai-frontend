import { describe, expect, it } from 'vitest'
import { createMenuTestRouter } from '@/router/test/menuTestRouter'
import type { MenuGroupItem } from './types'
import { bottomTabGroups, buildMenuGroups, desktopNavGroups, menuItemRegistry } from './menuConfig'

describe('menuItemRegistry', () => {
  const router = createMenuTestRouter()

  // 選單可見性讀的是 route meta；path 對不到路由時 meta 為空，項目會變成永遠可見。
  it.each(Object.values(menuItemRegistry).map((item) => [item.name, item.path]))(
    '%s（%s）對得到實際路由',
    (_name, path) => {
      expect(router.resolve(path).matched.length).toBeGreaterThan(0)
    },
  )

  it('桌面與手機更多抽屜都提供餐廳入口，且不增加底部分頁（L1）', () => {
    const build = (groups: typeof desktopNavGroups): MenuGroupItem[] =>
      buildMenuGroups(groups, { canAccess: () => true })
    const desktop = build(desktopNavGroups)
    const mobile = build(bottomTabGroups)
    expect(desktop.find((group) => group.name === '餐廳')?.children).toMatchObject([
      { name: '餐廳點餐', path: '/restaurant' },
      { name: '我的購物車', path: '/restaurant/carts' },
    ])
    expect(mobile).toHaveLength(4)
    expect(mobile.find((group) => group.name === '更多')?.children).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: '餐廳點餐', path: '/restaurant' }),
        expect.objectContaining({ name: '我的購物車', path: '/restaurant/carts' }),
      ]),
    )
  })
})
