<script setup lang="ts">
/**
 * 手機寬度（< lg）底部導覽：取代原本 HeaderMobile 的漢堡選單。
 * 抽屜內容取自 config/navigation/menuConfig.ts 的 bottomTabGroups，
 * 項目權限判斷與桌面版導覽共用同一份 menuItemRegistry，但分群方式各自宣告。
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { bottomTabGroups, buildMenuGroups } from '@/config/navigation/menuConfig'
import { useIsPwaStandalone } from '@/core/offline/useIsPwaStandalone'
// 假設您有對應的 store 與 composable
import { useAuth } from '@/features/auth/composables/useAuth'
import type { BottomNavSheetAction } from './BottomNavSheet.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { logout } = useAuth()
const { isPwaStandalone } = useIsPwaStandalone()

const NAV_ICONS = {
  hub: '/images/guide/guide.png',
  records: '/images/nav/data-report.png',
  library: '/images/nav/book-shelf.png',
  note: '/images/note/note.png',
  more: '/images/nav/more.png',
  home: '/images/nav/house.png',
  guide: '/images/nav/adventure.png',
  about: '/images/nav/user-guide.png',
  login: '/images/nav/caveman.png',
  blogging: '/images/note/blogging.png',
}

// --- 資料過濾邏輯 ---
// 分群規則見 config/navigation/menuConfig.ts 的 bottomTabGroups，跟桌面版 Header 分法不同（更多/統計分析/理財合併成一個抽屜），
// 但共用同一份 menuItemRegistry 的項目權限定義，不在這裡重複判斷。
const menuGroups = computed(() =>
  buildMenuGroups(bottomTabGroups, {
    hasModule: (code) => authStore.hasModule(code),
    isPwaStandalone: isPwaStandalone.value,
  }),
)
const findGroup = (name: string) => menuGroups.value.find((group) => group.name === name)

const recordsItems = computed(() => findGroup('紀錄')?.children ?? [])
const libraryItems = computed(() => findGroup('資料庫')?.children ?? [])
const articleItems = computed(() => findGroup('筆記')?.children ?? [])
const moreItems = computed(() => findGroup('更多')?.children ?? [])

const moreActions = computed<BottomNavSheetAction[]>(() => {
  if (!authStore.user) return []
  const actions: BottomNavSheetAction[] = []
  if (authStore.isAdmin) {
    actions.push({ name: '後台管理', handler: () => router.push('/admin') })
  }
  actions.push({ name: '登出', handler: () => void logout(), tone: 'danger' })
  return actions
})

// --- 抽屜控制邏輯 ---
type SheetKey = 'records' | 'library' | 'article' | 'more'

const openSheet = ref<SheetKey | null>(null)
const closeSheet = (): void => {
  openSheet.value = null
}
const toggleSheet = (key: SheetKey): void => {
  openSheet.value = openSheet.value === key ? null : key
}

watch(
  () => route.path,
  () => closeSheet(),
)

// --- DRY 映射配置 ---
const tabClass = (active: boolean): string =>
  [
    'flex flex-1 flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-bold transition-colors',
    active ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-400 dark:text-zinc-400',
  ].join(' ')

// 登入後導覽列定義
const loggedInTabs = computed(() => [
  {
    id: 'hub',
    label: '功能中心',
    icon: NAV_ICONS.hub,
    isLink: true,
    to: '/hub',
    active: route.path === '/hub',
    show: true,
  },
  {
    id: 'records',
    label: '紀錄',
    icon: NAV_ICONS.records,
    isLink: false,
    active: openSheet.value === 'records',
    show: recordsItems.value.length > 0,
  },
  {
    id: 'library',
    label: '資料庫',
    icon: NAV_ICONS.library,
    isLink: false,
    active: openSheet.value === 'library',
    show: libraryItems.value.length > 0,
  },
  {
    id: 'article',
    label: '筆記/文章',
    icon: NAV_ICONS.note,
    isLink: false,
    active: openSheet.value === 'article',
    show: articleItems.value.length > 0,
  },
  {
    id: 'more',
    label: '更多',
    icon: NAV_ICONS.more,
    isLink: false,
    active: openSheet.value === 'more',
    show: true,
  },
])

// 未登入導覽列定義
const loggedOutTabs = computed(() => [
  { id: 'home', label: '首頁', icon: NAV_ICONS.home, to: '/', active: route.path === '/' },
  {
    id: 'guide',
    label: '使用指南',
    icon: NAV_ICONS.guide,
    to: '/guide',
    active: route.path === '/guide',
  },
  {
    id: 'about',
    label: '關於',
    icon: NAV_ICONS.about,
    to: '/about',
    active: route.path === '/about',
  },
  {
    id: 'publicArticles',
    label: '公開文章',
    icon: NAV_ICONS.blogging,
    to: '/articles',
    active: route.path === '/articles',
  },
])
</script>

<template>
  <nav
    class="app-z-nav-dropdown fixed inset-x-0 bottom-0 flex items-stretch border-t border-gray-200 bg-white shadow-[0_-4px_16px_rgba(0,0,0,0.06)] lg:hidden dark:border-zinc-800 dark:bg-zinc-900"
    style="
      height: calc(var(--site-bottom-nav-height) + env(safe-area-inset-bottom));
      padding-bottom: env(safe-area-inset-bottom);
    "
    aria-label="主要導覽"
  >
    <!-- 已登入 -->
    <template v-if="authStore.isLoggedIn">
      <template v-for="tab in loggedInTabs" :key="tab.id">
        <!-- 轉跳連結：加上 @click="closeSheet" 解決重複點擊問題 -->
        <RouterLink
          v-if="tab.show && tab.isLink"
          :to="tab.to!"
          :class="tabClass(tab.active)"
          @click="closeSheet"
        >
          <img :src="tab.icon" alt="" class="h-5 w-5 object-contain" width="20" height="20" />
          <span>{{ tab.label }}</span>
        </RouterLink>

        <!-- 抽屜按鈕 -->
        <button
          v-else-if="tab.show && !tab.isLink"
          type="button"
          :class="tabClass(tab.active)"
          :aria-expanded="tab.active"
          @click="toggleSheet(tab.id as SheetKey)"
        >
          <img :src="tab.icon" alt="" class="h-5 w-5 object-contain" width="20" height="20" />
          <span>{{ tab.label }}</span>
        </button>
      </template>
    </template>

    <!-- 未登入 -->
    <template v-else>
      <RouterLink
        v-for="tab in loggedOutTabs"
        :key="tab.id"
        :to="tab.to"
        :class="tabClass(tab.active)"
        @click="closeSheet"
      >
        <img :src="tab.icon" alt="" class="h-5 w-5 object-contain" width="20" height="20" />
        <span>{{ tab.label }}</span>
      </RouterLink>

      <RouterLink
        to="/login"
        class="flex flex-1 flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-bold text-indigo-600 dark:text-indigo-400"
        @click="closeSheet"
      >
        <img :src="NAV_ICONS.login" alt="" class="h-5 w-5 object-contain" width="20" height="20" />
        <span>登入</span>
      </RouterLink>
    </template>
  </nav>

  <!-- 抽屜群組 -->
  <BottomNavSheet
    :visible="openSheet === 'records'"
    title="紀錄"
    :items="recordsItems"
    @close="closeSheet"
  />
  <BottomNavSheet
    :visible="openSheet === 'library'"
    title="資料庫"
    :items="libraryItems"
    @close="closeSheet"
  />
  <BottomNavSheet
    :visible="openSheet === 'article'"
    title="筆記/文章"
    :items="articleItems"
    @close="closeSheet"
  />
  <BottomNavSheet
    :visible="openSheet === 'more'"
    title="更多"
    :items="moreItems"
    :actions="moreActions"
    @close="closeSheet"
  />
</template>
