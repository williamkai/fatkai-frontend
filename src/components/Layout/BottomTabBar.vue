<script setup lang="ts">
import NavLink from './NavLink.vue'
/**
 * 手機寬度（< lg）底部導覽：取代原本 HeaderMobile 的漢堡選單。
 * 登入後的 tab 與抽屜內容直接由 config/navigation/menuConfig.ts 的 bottomTabGroups 產生，
 * 項目權限判斷與桌面版導覽共用 useMenuGroups（讀 route meta），不在這裡用群組名稱反查。
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  bottomTabGroups,
  FALLBACK_NAV_ICON,
  menuItemRegistry,
} from '@/config/navigation/menuConfig'
import { useMenuGroups } from '@/composables/useMenuGroups'
import { useSiteFeatureMenu } from '@/composables/useSiteFeatureMenu'
import type { MenuGroupItem, MenuLeafItem } from '@/config/navigation/types'
import { useAuth } from '@/features/auth/composables/useAuth'
import type { BottomNavSheetAction } from './BottomNavSheet.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { logout } = useAuth()

/** registry 沒有的入口圖示（功能中心、首頁、登入） */
const HUB_ICON = '/images/guide/guide.png'
const HOME_ICON = '/images/nav/house.png'
const LOGIN_ICON = '/images/nav/caveman.png'

/** 訪客維持五個 tab：首頁／使用指南／公開文章／更多／登入，其餘公開項目放入「更多」。 */
const GUEST_TAB_PATHS: readonly string[] = [
  '/',
  menuItemRegistry.guide.path,
  menuItemRegistry.publicArticles.path,
]
const siteLinks = useSiteFeatureMenu()
const guestTabs = computed<MenuLeafItem[]>(() =>
  GUEST_TAB_PATHS.flatMap((path: string): MenuLeafItem[] => {
    const item = siteLinks.value.find((link) => link.path === path)
    return item && !item.children ? [item] : []
  }),
)

// 沒有可見項目的群組已由 useMenuGroups 拿掉，對應的 tab 也就不顯示
const menuGroups = useMenuGroups(bottomTabGroups)
const visibleGroups = computed<MenuGroupItem[]>(() => {
  if (authStore.isLoggedIn) return menuGroups.value

  const children = siteLinks.value.filter(
    (item): item is MenuLeafItem => !item.children && !GUEST_TAB_PATHS.includes(item.path),
  )
  return children.length > 0 ? [{ name: '更多', icon: FALLBACK_NAV_ICON, children }] : []
})

const accountActions = computed<BottomNavSheetAction[]>(() => {
  if (!authStore.user) return []
  const actions: BottomNavSheetAction[] = []
  if (authStore.isAdmin) {
    actions.push({ name: '後台管理', handler: () => router.push('/admin') })
  }
  actions.push({ name: '登出', handler: () => void logout(), tone: 'danger' })
  return actions
})

// --- 抽屜控制邏輯 ---
const openGroupName = ref<string | null>(null)
const openGroup = computed(
  () => visibleGroups.value.find((group) => group.name === openGroupName.value) ?? null,
)

const closeSheet = (): void => {
  openGroupName.value = null
}
const toggleSheet = (groupName: string): void => {
  openGroupName.value = openGroupName.value === groupName ? null : groupName
}

watch(
  () => route.path,
  () => closeSheet(),
)

const tabClass = (active: boolean): string =>
  [
    'flex flex-1 flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-bold transition-colors',
    active ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-500 dark:text-zinc-400',
  ].join(' ')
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
      <RouterLink to="/hub" :class="tabClass(route.path === '/hub')" @click="closeSheet">
        <img :src="HUB_ICON" alt="" class="h-5 w-5 object-contain" width="20" height="20" />
        <span>功能中心</span>
      </RouterLink>
    </template>

    <!-- 未登入 -->
    <template v-else>
      <NavLink
        v-for="tab in guestTabs"
        :key="tab.path"
        :to="tab.path"
        :guide-type="tab.guideType"
        :class="tabClass(route.path === tab.path)"
        @click="closeSheet"
      >
        <img
          :src="tab.path === '/' ? HOME_ICON : (tab.icon ?? FALLBACK_NAV_ICON)"
          alt=""
          class="h-5 w-5 object-contain"
          width="20"
          height="20"
        />
        <span>{{ tab.name }}</span>
      </NavLink>
    </template>

    <button
      v-for="group in visibleGroups"
      :key="group.name"
      type="button"
      :class="tabClass(openGroupName === group.name)"
      :aria-expanded="openGroupName === group.name"
      aria-controls="bottom-nav-sheet"
      @click="toggleSheet(group.name)"
    >
      <img
        :src="group.icon ?? FALLBACK_NAV_ICON"
        alt=""
        class="h-5 w-5 object-contain"
        width="20"
        height="20"
      />
      <span>{{ group.name }}</span>
    </button>

    <RouterLink
      v-if="!authStore.isLoggedIn"
      to="/login"
      :class="tabClass(true)"
      @click="closeSheet"
    >
      <img :src="LOGIN_ICON" alt="" class="h-5 w-5 object-contain" width="20" height="20" />
      <span>登入</span>
    </RouterLink>
  </nav>

  <!-- 抽屜：內容依目前打開的群組決定 -->
  <BottomNavSheet
    :visible="openGroup !== null"
    :title="openGroup?.name ?? ''"
    :items="openGroup?.children ?? []"
    :actions="openGroup?.showAccountActions ? accountActions : undefined"
    @close="closeSheet"
  />
</template>
