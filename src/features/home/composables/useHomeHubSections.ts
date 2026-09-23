import type { ComputedRef } from 'vue'
import type { MenuGroupItem, MenuItem, MenuLeafItem } from '@/config/navigation/types'

export interface UseHomeHubSectionsReturn {
  groups: ComputedRef<MenuGroupItem[]>
  flatLinks: ComputedRef<MenuLeafItem[]>
}

/**
 * HomeHub 專屬的分類排序設定，只影響首頁 Hub 分頁的排列順序，
 * 不會動到 useSiteFeatureMenu()（Header／BottomTabBar 仍照原本順序與分組）。
 * order 數字越小排越前面；未列出的分組排在最後，彼此間維持 useSiteFeatureMenu() 給的原始順序。
 * 要調整 Hub 分頁順序，改這裡的設定即可。
 */
const HUB_GROUP_ORDER: Record<string, number> = {
  紀錄: 0,
  資料庫: 1,
  '筆記/文章': 2,
  理財: 3,
}

/** 未在 HUB_GROUP_ORDER 列出的分組，一律排在任何已設定的 order 之後（用大常數避免跟小數字的 order 撞在一起）。 */
const UNRANKED_ORDER_OFFSET = 1000

/** 把 useSiteFeatureMenu() 的樹拆成「有分組」與「無分組（訪客）」兩種可渲染形狀，並套用 Hub 專屬排序。 */
export function useHomeHubSections(links: ComputedRef<MenuItem[]>): UseHomeHubSectionsReturn {
  const groups = computed<MenuGroupItem[]>(() => {
    const rawGroups = links.value.filter((item): item is MenuGroupItem => !!item.children)
    const orderOf = (name: string, fallbackIndex: number): number =>
      HUB_GROUP_ORDER[name] ?? UNRANKED_ORDER_OFFSET + fallbackIndex

    return rawGroups
      .map((group, index) => ({ group, order: orderOf(group.name, index) }))
      .sort((a, b) => a.order - b.order)
      .map(({ group }) => group)
  })

  const flatLinks = computed<MenuLeafItem[]>(() =>
    links.value.filter((item): item is MenuLeafItem => !item.children && item.path !== '/'),
  )

  return { groups, flatLinks }
}
