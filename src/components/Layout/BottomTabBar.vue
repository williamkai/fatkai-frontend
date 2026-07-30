<script setup lang="ts">
/**
 * 手機寬度（< lg）底部導覽：取代原本 HeaderMobile 的漢堡選單。
 * tab 內容取自 useSiteFeatureMenu()，跟桌面版導覽同一份權限過濾資料。
 */
import { useAuth } from '@/features/auth/composables/useAuth'
import type { BottomNavSheetAction } from './BottomNavSheet.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { logout } = useAuth()
const links = useSiteFeatureMenu()

const findGroup = (name: string) => links.value.find((item) => item.children && item.name === name)

const recordsGroup = computed(() => findGroup('紀錄'))
const libraryGroup = computed(() => findGroup('資料庫'))
const noteGroup = computed(() => findGroup('筆記'))

const moreItems = computed(() => [
  ...(findGroup('統計分析')?.children ?? []),
  ...(findGroup('更多')?.children ?? []),
  ...(findGroup('理財')?.children ?? []),
])

const moreActions = computed<BottomNavSheetAction[]>(() => {
  if (!authStore.user) return []
  // 帳戶設定改由頂部導覽列的齒輪圖示統一進入（見 TheHeader.vue），避免跟這裡重複。
  const actions: BottomNavSheetAction[] = []
  if (authStore.isAdmin) {
    actions.push({ name: '後台管理', handler: () => router.push('/admin') })
  }
  actions.push({ name: '登出', handler: () => void logout(), tone: 'danger' })
  return actions
})

type SheetKey = 'records' | 'library' | 'more'

const openSheet = ref<SheetKey | null>(null)
const closeSheet = (): void => {
  openSheet.value = null
}
const toggleSheet = (key: SheetKey): void => {
  openSheet.value = openSheet.value === key ? null : key
}

const isHome = computed(() => route.path === '/')
const isHub = computed(() => route.path === '/hub')

// 直接跳頁的 tab（如「筆記」）沒有經過 BottomNavSheet 自己的 @close，換頁時要一併關掉還開著的抽屜。
watch(
  () => route.path,
  () => closeSheet(),
)

const tabClass = (active: boolean): string =>
  [
    'flex flex-1 flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-bold transition-colors',
    active ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-400 dark:text-gray-500',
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
    <template v-if="authStore.isLoggedIn">
      <RouterLink to="/hub" :class="tabClass(isHub)">
        <i-ep-compass class="h-5 w-5" />
        <span>功能</span>
      </RouterLink>

      <button
        v-if="recordsGroup"
        type="button"
        :class="tabClass(openSheet === 'records')"
        :aria-expanded="openSheet === 'records'"
        @click="toggleSheet('records')"
      >
        <i-ep-calendar class="h-5 w-5" />
        <span>紀錄</span>
      </button>

      <button
        v-if="libraryGroup"
        type="button"
        :class="tabClass(openSheet === 'library')"
        :aria-expanded="openSheet === 'library'"
        @click="toggleSheet('library')"
      >
        <i-ep-grid class="h-5 w-5" />
        <span>資料庫</span>
      </button>

      <RouterLink v-if="noteGroup" to="/note" :class="tabClass(route.path === '/note')">
        <i-ep-edit-pen class="h-5 w-5" />
        <span>筆記</span>
      </RouterLink>

      <button
        type="button"
        :class="tabClass(openSheet === 'more')"
        :aria-expanded="openSheet === 'more'"
        @click="toggleSheet('more')"
      >
        <i-ep-more class="h-5 w-5" />
        <span>更多</span>
      </button>
    </template>

    <template v-else>
      <RouterLink to="/" :class="tabClass(isHome)">
        <i-ep-house class="h-5 w-5" />
        <span>首頁</span>
      </RouterLink>
      <RouterLink to="/guide" :class="tabClass(route.path === '/guide')">
        <i-ep-reading class="h-5 w-5" />
        <span>使用指南</span>
      </RouterLink>
      <RouterLink to="/about" :class="tabClass(route.path === '/about')">
        <i-ep-info-filled class="h-5 w-5" />
        <span>關於</span>
      </RouterLink>
      <RouterLink
        to="/login"
        class="flex flex-1 flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-bold text-indigo-600 dark:text-indigo-400"
      >
        <i-ep-user class="h-5 w-5" />
        <span>登入</span>
      </RouterLink>
    </template>
  </nav>

  <BottomNavSheet
    :visible="openSheet === 'records'"
    title="紀錄"
    :items="recordsGroup?.children ?? []"
    @close="closeSheet"
  />
  <BottomNavSheet
    :visible="openSheet === 'library'"
    title="資料庫"
    :items="libraryGroup?.children ?? []"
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
