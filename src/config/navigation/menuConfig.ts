import { SystemModuleCode } from '@/core/types'
import type { MenuGroupItem } from '@/config/navigation/types'

/**
 * 導覽選單的單一事實來源。
 *
 * 分兩層：
 * 1. `menuItemRegistry`：每個功能項目「存不存在、需要什麼權限」只在這裡定義一次。
 * 2. `xxxGroups`：每個 UI 介面（桌面版下拉選單、手機底部抽屜…）各自的分群規則，
 *    彼此可以完全不同（例如手機版把「統計分析」「更多」「理財」合併成一個「更多」抽屜，
 *    桌面版則分開），但都是引用同一份 registry 的 key，不會各自重複定義權限判斷。
 *
 * 新增/搬移功能項目只改這支檔案；各 UI 元件不應該自己用 name 字串反查、重建分群。
 */

export interface MenuItemDef {
  key: string
  name: string
  path: string
  requiredModule?: SystemModuleCode
  /** 須同時開通陣列內所有模組才顯示 */
  requiredModulesAll?: SystemModuleCode[]
  /** 開通陣列內任一模組即顯示 */
  requiredModulesAny?: SystemModuleCode[]
  /** 即使未開通對應模組，PWA standalone 模式下仍顯示（目前只有理財 Local-Only 用到） */
  allowPwaStandaloneFallback?: boolean
}

export const menuItemRegistry = {
  analyticsOverview: {
    key: 'analyticsOverview',
    name: '分析總覽',
    path: '/analytics',
    requiredModulesAny: [SystemModuleCode.DIET_LOG, SystemModuleCode.WORKOUT_LOG],
  },
  guide: { key: 'guide', name: '使用指南', path: '/guide' },
  about: { key: 'about', name: '關於', path: '/about' },
  chat: { key: 'chat', name: '聊天室', path: '/chat' },
  lifeCalculator: { key: 'lifeCalculator', name: '人生計算器', path: '/life-calculator' },
  publicArticles: { key: 'publicArticles', name: '公開文章', path: '/articles' },
  dietLog: {
    key: 'dietLog',
    name: '飲食紀錄',
    path: '/diet-log',
    requiredModulesAll: [
      SystemModuleCode.DIET_LOG,
      SystemModuleCode.BODY_METRIC,
      SystemModuleCode.FOOD_LIB,
    ],
  },
  workoutLog: {
    key: 'workoutLog',
    name: '健身紀錄',
    path: '/workout-log',
    requiredModulesAll: [SystemModuleCode.WORKOUT_LOG, SystemModuleCode.EXERCISE_LIB],
  },
  bodyMetric: {
    key: 'bodyMetric',
    name: '體態紀錄',
    path: '/body-metric',
    requiredModule: SystemModuleCode.BODY_METRIC,
  },
  foodLibrary: {
    key: 'foodLibrary',
    name: '食物資料庫',
    path: '/food-library',
    requiredModule: SystemModuleCode.FOOD_LIB,
  },
  exerciseLibrary: {
    key: 'exerciseLibrary',
    name: '動作資料庫',
    path: '/exercise-library',
    requiredModule: SystemModuleCode.EXERCISE_LIB,
  },
  myNote: {
    key: 'myNote',
    name: '我的筆記',
    path: '/note',
    requiredModule: SystemModuleCode.NOTE,
  },
  // Local-Only 模式只保留給 PWA standalone 裝置（見 finance/routes.ts 的 allowPwaLocalOnlyFallback）：
  // 一般瀏覽器分頁沒有 FINANCE 權限就不顯示入口，只有已安裝 PWA 才維持「一律可見」。
  finance: {
    key: 'finance',
    name: '記帳理財',
    path: '/finance',
    requiredModulesAny: [SystemModuleCode.FINANCE],
    allowPwaStandaloneFallback: true,
  },
  dateInvite: {
    key: 'dateInvite',
    name: '約會邀請',
    path: '/date-invites',
    requiredModule: SystemModuleCode.DATE_INVITE,
  },
} as const satisfies Record<string, MenuItemDef>

export type MenuItemKey = keyof typeof menuItemRegistry

export interface MenuGroupDef {
  name: string
  itemKeys: MenuItemKey[]
}

/** 桌面版 Header 下拉選單分群（HeaderDesktop.vue 消費）。 */
export const desktopNavGroups: MenuGroupDef[] = [
  { name: '統計分析', itemKeys: ['analyticsOverview'] },
  { name: '更多', itemKeys: ['guide', 'about', 'chat', 'lifeCalculator', 'dateInvite'] },
  { name: '紀錄', itemKeys: ['dietLog', 'workoutLog', 'bodyMetric'] },
  { name: '資料庫', itemKeys: ['foodLibrary', 'exerciseLibrary'] },
  { name: '筆記/文章', itemKeys: ['myNote', 'publicArticles'] },
  { name: '理財', itemKeys: ['finance'] },
]

/** 手機底部導覽抽屜分群（BottomTabBar.vue 消費）：跟桌面版分法不同，統計分析/更多/理財合併成一個抽屜。 */
export const bottomTabGroups: MenuGroupDef[] = [
  { name: '紀錄', itemKeys: ['dietLog', 'workoutLog', 'bodyMetric'] },
  { name: '資料庫', itemKeys: ['foodLibrary', 'exerciseLibrary'] },
  { name: '筆記', itemKeys: ['myNote', 'publicArticles'] },
  {
    name: '更多',
    itemKeys: [
      'analyticsOverview',
      'guide',
      'about',
      'finance',
      'chat',
      'lifeCalculator',
      'dateInvite',
    ],
  },
]

export interface BuildMenuGroupsContext {
  hasModule: (code: SystemModuleCode) => boolean
  isPwaStandalone: boolean
}

function isItemVisible(item: MenuItemDef, ctx: BuildMenuGroupsContext): boolean {
  if (item.requiredModulesAll && !item.requiredModulesAll.every((code) => ctx.hasModule(code))) {
    return false
  }
  if (item.requiredModule && !ctx.hasModule(item.requiredModule)) {
    return false
  }
  if (item.requiredModulesAny) {
    const hasAnyModule = item.requiredModulesAny.some((code) => ctx.hasModule(code))
    const pwaFallback = item.allowPwaStandaloneFallback === true && ctx.isPwaStandalone
    if (!hasAnyModule && !pwaFallback) return false
  }
  return true
}

/** 依權限過濾 registry 項目，組成指定介面的分群結果；沒有可見項目的分群會被整組拿掉。 */
export function buildMenuGroups(
  groupDefs: MenuGroupDef[],
  ctx: BuildMenuGroupsContext,
): MenuGroupItem[] {
  return groupDefs
    .map((group) => ({
      name: group.name,
      children: group.itemKeys
        .map((key) => menuItemRegistry[key])
        .filter((item) => isItemVisible(item, ctx)),
    }))
    .filter((group) => group.children.length > 0)
}
