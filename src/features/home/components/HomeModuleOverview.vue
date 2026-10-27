<script setup lang="ts">
import GuideLink from './GuideLink.vue'
import { MODULE_NAME_MAP } from '@/config/modules'
import type { NoteGuideType } from '@/features/note/types'
import type { RouteLocationRaw } from 'vue-router'
import {
  GUIDE_EXTRA_ENTRIES,
  GUIDE_MODULES,
  GUIDE_MODULE_CATEGORY_LABEL,
  GUIDE_MODULE_ICONS,
  type GuideModuleCategory,
} from '../data/guideModules'

const { pendingType, navigateToGuide } = useGuideNavigation()

const CATEGORY_ORDER: GuideModuleCategory[] = ['records', 'libraries', 'other']

/** 首頁分類 → 指南模組說明錨點（須與 GuideIntroView section id 一致） */
const GUIDE_MODULE_SECTION_HASH: Record<GuideModuleCategory, string> = {
  libraries: '#guide-module-database',
  records: '#guide-module-records',
  other: '#guide-module-other',
}

const moduleSections = computed(() =>
  CATEGORY_ORDER.map((cat) => ({
    category: cat,
    title: GUIDE_MODULE_CATEGORY_LABEL[cat],
    items: [
      ...GUIDE_MODULES.filter((m) => m.category === cat).map((m) => ({
        type: m.code as NoteGuideType,
        icon: GUIDE_MODULE_ICONS[m.code],
        title: MODULE_NAME_MAP[m.code],
        summary: m.summary,
        guideLink: m.guideLink,
      })),
      ...GUIDE_EXTRA_ENTRIES.filter((e) => e.category === cat).map((e) => ({
        type: e.type as NoteGuideType,
        icon: e.icon,
        title: e.title,
        summary: e.summary,
        guideLink: undefined,
      })),
    ],
  })),
)

/** 左鍵點擊才查導覽文章再轉跳；帶修飾鍵（新分頁等）時交給瀏覽器，走 href 備援（有寫死指南頁就是該頁，否則是總指南） */
const handleCardClick = (
  event: MouseEvent,
  type: NoteGuideType,
  fallback: RouteLocationRaw | null,
): void => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  void navigateToGuide(type, fallback)
}
</script>

<template>
  <section
    id="module-overview"
    class="scroll-mt-28 mt-20 sm:mt-24 xl:mt-28 space-y-10 sm:space-y-12 max-w-6xl xl:max-w-7xl mx-auto"
  >
    <div class="text-center space-y-3 px-2">
      <h2
        class="text-2xl sm:text-3xl xl:text-4xl font-black tracking-tight text-gray-950 dark:text-white"
      >
        所有功能
      </h2>
      <p
        class="text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-400 max-w-2xl xl:max-w-3xl mx-auto leading-relaxed"
      >
        以下依用途分類，點卡片查看該功能的操作說明；想先了解整體概念，可以看
        <GuideLink
          type="OVERVIEW"
          :fallback="{ name: 'Guide' }"
          class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
          >使用指南</GuideLink
        >。
      </p>
    </div>

    <div
      class="rounded-3xl border border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 px-4 sm:px-6 py-10 md:px-10 xl:px-12 space-y-12 sm:space-y-16 shadow-inner"
    >
      <section v-for="block in moduleSections" :key="block.category" class="space-y-6">
        <div
          class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-gray-100 dark:border-zinc-800/80 pb-4"
        >
          <h3
            class="text-lg sm:text-xl font-extrabold text-gray-950 dark:text-white flex items-center gap-2"
          >
            <span class="w-1 h-5 bg-indigo-500 rounded-full" aria-hidden="true"></span>
            {{ block.title }}
          </h3>
          <GuideLink
            type="OVERVIEW"
            :fallback="{ name: 'Guide', hash: GUIDE_MODULE_SECTION_HASH[block.category] }"
            class="text-xs sm:text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 shrink-0"
            >前往使用指南看詳細說明 →</GuideLink
          >
        </div>

        <ul class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          <li v-for="row in block.items" :key="row.type">
            <RouterLink v-slot="{ href }" :to="row.guideLink ?? { name: 'Guide' }" custom>
              <a
                :href="href"
                :aria-label="`${row.title}：前往指南`"
                :aria-busy="pendingType === row.type"
                :class="{ 'opacity-70 cursor-progress': pendingType === row.type }"
                class="group h-full flex flex-col p-6 gap-3 bg-white dark:bg-zinc-900/80 rounded-3xl border border-gray-100 dark:border-zinc-800 shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-indigo-200 dark:hover:border-indigo-900 transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
                @click="handleCardClick($event, row.type, row.guideLink ?? null)"
              >
                <div class="flex items-start gap-4">
                  <img
                    :src="row.icon"
                    alt=""
                    class="w-10 h-10 sm:w-11 sm:h-11 shrink-0 object-contain"
                    width="44"
                    height="44"
                    aria-hidden="true"
                  />
                  <div class="min-w-0">
                    <h4 class="text-base font-bold text-gray-950 dark:text-white leading-snug">
                      {{ row.title }}
                    </h4>
                    <p
                      class="text-sm text-gray-600 dark:text-gray-400 mt-2 leading-relaxed line-clamp-3"
                    >
                      {{ row.summary }}
                    </p>
                  </div>
                </div>
                <div
                  class="mt-auto pt-4 flex justify-end border-t border-gray-50 dark:border-zinc-800/50"
                  aria-hidden="true"
                >
                  <span
                    class="text-xs sm:text-sm font-semibold text-gray-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors"
                  >
                    {{ pendingType === row.type ? '查詢導覽中…' : '前往指南 →' }}
                  </span>
                </div>
              </a>
            </RouterLink>
          </li>
        </ul>
      </section>
    </div>
  </section>
</template>
