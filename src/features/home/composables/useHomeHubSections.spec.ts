import { computed } from 'vue'
import { describe, expect, it } from 'vitest'
import type { MenuItem } from '@/config/navigation/types'
import { useHomeHubSections } from './useHomeHubSections'

describe('useHomeHubSections', () => {
  it('把有 children 的項目歸為 groups，其餘（排除首頁）歸為 flatLinks', () => {
    const links = computed<MenuItem[]>(() => [
      { name: '首頁', path: '/' },
      { name: '公開文章', path: '/articles' },
      { name: '紀錄', children: [{ name: '飲食紀錄', path: '/diet-log' }] },
    ])

    const { groups, flatLinks } = useHomeHubSections(links)

    expect(groups.value.map((g) => g.name)).toEqual(['紀錄'])
    expect(flatLinks.value.map((l) => l.path)).toEqual(['/articles'])
  })

  it('依 HUB_GROUP_ORDER 設定排序分組，即使來源順序不同', () => {
    const links = computed<MenuItem[]>(() => [
      { name: '理財', children: [{ name: '記帳理財', path: '/finance' }] },
      { name: '筆記/文章', children: [{ name: '我的筆記', path: '/note' }] },
      { name: '紀錄', children: [{ name: '飲食紀錄', path: '/diet-log' }] },
      { name: '資料庫', children: [{ name: '食物資料庫', path: '/food-library' }] },
    ])

    const { groups } = useHomeHubSections(links)

    expect(groups.value.map((g) => g.name)).toEqual(['紀錄', '資料庫', '筆記/文章', '理財'])
  })

  it('未列在 HUB_GROUP_ORDER 的分組排在最後，彼此間維持原始順序', () => {
    const links = computed<MenuItem[]>(() => [
      { name: '統計分析', children: [{ name: '分析總覽', path: '/analytics' }] },
      { name: '紀錄', children: [{ name: '飲食紀錄', path: '/diet-log' }] },
      { name: '更多', children: [{ name: '使用指南', path: '/guide' }] },
    ])

    const { groups } = useHomeHubSections(links)

    expect(groups.value.map((g) => g.name)).toEqual(['紀錄', '統計分析', '更多'])
  })
})
