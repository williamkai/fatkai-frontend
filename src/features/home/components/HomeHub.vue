<script setup lang="ts">
/**
 * 登入後的首頁：Bento 卡片作為功能入口總覽，取代原本行銷首頁。
 * 分組沿用 useSiteFeatureMenu()（跟頂部導覽同一份權限過濾資料）——
 * 有分組時改用分頁切換（見 activeGroupName），避免路由一多、卡片一長串要滑很久。
 * 桌機寬螢幕（lg 以上）已有 HeaderDesktop 的下拉選單可以導覽，這裡的分類按鈕/卡片會是重複導覽，
 * 改顯示簡單歡迎詞，交由頂部導覽列負責（見下方 lg:hidden／hidden lg:flex 兩塊）。
 */
import { useHomeHubSections } from '../composables/useHomeHubSections'
import { resolveNavIcon, resolveNavSubtitle } from '@/config/navigation/navIcons'

const authStore = useAuthStore()
const links = useSiteFeatureMenu()
const { groups, flatLinks } = useHomeHubSections(links)

const activeGroupName = ref<string | null>(null)

watch(
  groups,
  (next) => {
    if (!next.some((group) => group.name === activeGroupName.value)) {
      activeGroupName.value = next[0]?.name ?? null
    }
  },
  { immediate: true },
)

const activeGroup = computed(
  () => groups.value.find((group) => group.name === activeGroupName.value) ?? null,
)

const cardClass =
  'flex flex-col gap-3 rounded-3xl bg-linear-to-br from-indigo-50 to-white p-5 shadow-sm ring-1 ring-black/[0.04] transition-transform hover:-translate-y-0.5 dark:from-indigo-950/40 dark:to-zinc-900 dark:ring-white/[0.06]'

const tabClass = (active: boolean): string =>
  [
    'shrink-0 rounded-xl px-4 py-2 text-sm font-bold whitespace-nowrap transition-all active:scale-95',
    active
      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
      : 'bg-gray-50 text-gray-600 hover:bg-gray-100 dark:bg-zinc-900/50 dark:text-gray-300 dark:hover:bg-zinc-700',
  ].join(' ')
</script>

<template>
  <div class="space-y-6">
    <div class="hidden lg:flex flex-col items-center justify-center gap-2 py-24 text-center">
      <p class="text-2xl font-black text-gray-900 dark:text-white">
        歡迎回來，{{ authStore.displayName }}
      </p>
      <p class="text-sm text-gray-500 dark:text-gray-400">請從上方導覽列選擇要前往的功能</p>
    </div>

    <div
      v-if="flatLinks.length > 0 && groups.length === 0"
      class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 lg:hidden"
    >
      <RouterLink v-for="item in flatLinks" :key="item.path" :to="item.path" :class="cardClass">
        <img
          :src="resolveNavIcon(item.name)"
          class="h-8 w-8 text-indigo-600 dark:text-indigo-400"
        />
        <div>
          <p class="text-base font-extrabold text-gray-900 dark:text-white">{{ item.name }}</p>
          <p
            v-if="resolveNavSubtitle(item.name)"
            class="mt-0.5 text-xs text-gray-500 dark:text-gray-400"
          >
            {{ resolveNavSubtitle(item.name) }}
          </p>
        </div>
      </RouterLink>
    </div>

    <template v-if="groups.length > 0">
      <div class="flex flex-wrap gap-2 lg:hidden">
        <button
          v-for="group in groups"
          :key="group.name"
          type="button"
          :class="tabClass(group.name === activeGroupName)"
          @click="activeGroupName = group.name"
        >
          {{ group.name }}
        </button>
      </div>

      <div
        v-if="activeGroup"
        class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 lg:hidden"
      >
        <RouterLink
          v-for="item in activeGroup.children"
          :key="item.path"
          :to="item.path"
          :class="cardClass"
        >
          <img
            :src="resolveNavIcon(item.name)"
            class="h-8 w-8 text-indigo-600 dark:text-indigo-400"
          />
          <div>
            <p class="text-base font-extrabold text-gray-900 dark:text-white">{{ item.name }}</p>
            <p
              v-if="resolveNavSubtitle(item.name)"
              class="mt-0.5 text-xs text-gray-500 dark:text-gray-400"
            >
              {{ resolveNavSubtitle(item.name) }}
            </p>
          </div>
        </RouterLink>
      </div>
    </template>
  </div>
</template>
