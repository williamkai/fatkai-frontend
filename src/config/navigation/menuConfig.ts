import type { MenuGroupItem, MenuLeafItem } from '@/config/navigation/types'
import type { NoteGuideType } from '@/features/note/types'

/**
 * 導覽選單的單一事實來源。
 *
 * 分兩層：
 * 1. `menuItemRegistry`：每個功能項目的名稱、路徑、圖示只在這裡定義一次。
 *    權限不寫在這裡——可見性一律依該 path 的 route meta 判斷（見 composables/useMenuGroups.ts），
 *    route 的 requiredModule* 是唯一事實來源，選單與路由守衛不會各寫一份。
 * 2. `xxxGroups`：每個 UI 介面（桌面版下拉選單、手機底部抽屜…）各自的分群規則，
 *    彼此可以完全不同（例如手機版把「統計分析」「更多」「理財」合併成一個「更多」抽屜，
 *    桌面版則分開），但都是引用同一份 registry 的 key。
 *
 * 新增/搬移功能項目只改這支檔案；各 UI 元件不應該自己用 name 字串反查、重建分群。
 */

export interface MenuItemDef {
  name: string
  path: string
  /** public/ 底下的圖示路徑（首頁 hub 卡片、底部導覽抽屜） */
  icon: string
  /** 首頁 hub 卡片副標題 */
  subtitle?: string
  /** 點擊先查後端導覽文章，沒有文章或讀取失敗才退回 path */
  guideType?: NoteGuideType
}

/** 選單項目沒有對應圖示時的通用備用圖（「更多」圖示），例如訪客選單的「首頁」 */
export const FALLBACK_NAV_ICON = '/images/nav/more.png'

export const menuItemRegistry = {
  analyticsOverview: {
    name: '分析總覽',
    path: '/analytics',
    icon: '/images/analytics/datagovernance.png',
    subtitle: '用數據看見改變',
  },
  guide: {
    name: '使用指南',
    path: '/guide',
    icon: '/images/nav/adventure.png',
    guideType: 'OVERVIEW',
  },
  about: { name: '關於', path: '/about', icon: '/images/nav/user-guide.png' },
  chat: { name: '聊天室', path: '/chat', icon: '/images/chat/chat.png' },
  lifeCalculator: {
    name: '人生計算器',
    path: '/life-calculator',
    icon: '/images/life-calculator/hourglass.png',
  },
  publicArticles: { name: '公開文章', path: '/articles', icon: '/images/note/blogging.png' },
  dietLog: {
    name: '飲食紀錄',
    path: '/diet-log',
    icon: '/images/diet/bento.png',
  },
  workoutLog: {
    name: '健身紀錄',
    path: '/workout-log',
    icon: '/images/workout-log/WorkoutLog.png',
  },
  coaching: {
    name: '教練中心',
    path: '/coaching',
    icon: '/images/fitness-coaching/coach.png',
  },
  bodyMetric: {
    name: '體態紀錄',
    path: '/body-metric',
    icon: '/images/body-metric/obesity.png',
  },
  foodLibrary: {
    name: '食物資料庫',
    path: '/food-library',
    icon: '/images/library/FoodLib.png',
    subtitle: '瀏覽與建立食物',
  },
  exerciseLibrary: {
    name: '動作資料庫',
    path: '/exercise-library',
    icon: '/images/library/ExerciseLib.png',
    subtitle: '瀏覽與建立動作',
  },
  recommendationBlocklist: {
    name: '推薦黑名單',
    path: '/food-recommendation/blocklist',
    icon: '/images/food-recommendation/blocklist.png',
    subtitle: '管理不再推薦的食物',
  },
  myNote: {
    name: '我的筆記',
    path: '/note',
    icon: '/images/note/note.png',
    subtitle: '隨手記點什麼',
  },
  finance: {
    name: '記帳理財',
    path: '/finance',
    icon: '/images/finance/dashboard.png',
  },
  shop: {
    name: '商品目錄',
    path: '/shop',
    icon: '/images/shop/supermarket.png',
    subtitle: '探索商品與規格價格',
  },
  dateInvite: {
    name: '約會邀請',
    path: '/date-invites',
    icon: '/images/date/date.png',
  },
  shopCart: {
    name: '購物車',
    path: '/shop/cart',
    icon: '/images/shop/shopping-cart.png',
  },
  shopOrders: {
    name: '我的訂單',
    path: '/shop/orders',
    icon: '/images/shop/checklist.png',
  },
  imageTransform: {
    name: '圖片轉換',
    path: '/image-transforms',
    icon: '/images/Image-conversion/changer.png',
  },
} as const satisfies Record<string, MenuItemDef>

export type MenuItemKey = keyof typeof menuItemRegistry

export interface MenuGroupDef {
  name: string
  itemKeys: MenuItemKey[]
  /** 手機底部導覽的 tab 圖示（public/ 路徑） */
  icon?: string
  /** 抽屜底部是否顯示帳戶動作（後台管理／登出） */
  showAccountActions?: boolean
}

/** 桌面版 Header 下拉選單分群（HeaderDesktop.vue 消費）。 */
export const desktopNavGroups: MenuGroupDef[] = [
  { name: '統計分析', itemKeys: ['analyticsOverview'] },
  {
    name: '更多',
    itemKeys: [
      'guide',
      'about',
      'chat',
      'lifeCalculator',
      'dateInvite',
      'imageTransform',
      'coaching',
    ],
  },
  { name: '紀錄', itemKeys: ['dietLog', 'workoutLog', 'bodyMetric'] },
  { name: '資料庫', itemKeys: ['foodLibrary', 'exerciseLibrary', 'recommendationBlocklist'] },
  { name: '筆記/文章', itemKeys: ['myNote', 'publicArticles'] },
  { name: '理財', itemKeys: ['finance'] },
  { name: '購物', itemKeys: ['shop', 'shopCart', 'shopOrders'] },
]

/** 手機底部導覽抽屜分群（BottomTabBar.vue 消費）：跟桌面版分法不同，統計分析/更多/理財合併成一個抽屜。 */
export const bottomTabGroups: MenuGroupDef[] = [
  {
    name: '紀錄',
    icon: '/images/nav/data-report.png',
    itemKeys: ['dietLog', 'workoutLog', 'bodyMetric'],
  },
  {
    name: '資料庫',
    icon: '/images/nav/book-shelf.png',
    itemKeys: ['foodLibrary', 'exerciseLibrary', 'recommendationBlocklist'],
  },
  { name: '筆記/文章', icon: '/images/note/note.png', itemKeys: ['myNote', 'publicArticles'] },
  {
    name: '更多',
    icon: '/images/nav/more.png',
    showAccountActions: true,
    itemKeys: [
      'analyticsOverview',
      'guide',
      'about',
      'finance',
      'shop',
      'shopCart',
      'shopOrders',
      'chat',
      'lifeCalculator',
      'dateInvite',
      'imageTransform',
      'coaching',
    ],
  },
]

export interface BuildMenuGroupsContext {
  /** 目前使用者能否進入該路徑（由呼叫端以 route meta 判斷，見 useMenuGroups） */
  canAccess: (path: string) => boolean
}

/** registry 項目轉成 UI 用的選單項目 */
export function toMenuLeaf({ name, path, icon, subtitle, guideType }: MenuItemDef): MenuLeafItem {
  return { name, path, icon, subtitle, guideType }
}

/** 依權限過濾 registry 項目，組成指定介面的分群結果；沒有可見項目的分群會被整組拿掉。 */
export function buildMenuGroups(
  groupDefs: MenuGroupDef[],
  ctx: BuildMenuGroupsContext,
): MenuGroupItem[] {
  return groupDefs
    .map(({ itemKeys, ...groupMeta }) => ({
      ...groupMeta,
      children: itemKeys
        .map((key): MenuItemDef => menuItemRegistry[key])
        .filter((item) => ctx.canAccess(item.path))
        .map(toMenuLeaf),
    }))
    .filter((group) => group.children.length > 0)
}
