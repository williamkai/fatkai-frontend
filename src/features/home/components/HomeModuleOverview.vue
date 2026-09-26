<script setup lang="ts">
import { MODULE_NAME_MAP } from '@/config/modules'
import {
  GUIDE_MODULES,
  GUIDE_MODULE_CATEGORY_LABEL,
  GUIDE_MODULE_ICONS,
  type GuideModuleCategory,
} from '../data/guideModules'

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
    items: GUIDE_MODULES.filter((m) => m.category === cat).map((m) => ({
      code: m.code,
      icon: GUIDE_MODULE_ICONS[m.code],
      title: MODULE_NAME_MAP[m.code],
      summary: m.summary,
      guideLink: m.guideLink,
    })),
  })),
)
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
        基本功能導覽
      </h2>
      <p
        class="text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-400 max-w-2xl xl:max-w-3xl mx-auto leading-relaxed"
      >
        以下依用途分類，想看完整操作說明可以點進
        <RouterLink
          :to="{ name: 'Guide' }"
          class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
          >使用指南</RouterLink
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
          <RouterLink
            :to="{ name: 'Guide', hash: GUIDE_MODULE_SECTION_HASH[block.category] }"
            class="text-xs sm:text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 shrink-0"
            >前往使用指南看詳細說明 →</RouterLink
          >
        </div>

        <ul class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          <li v-for="row in block.items" :key="row.code">
            <BaseCard
              hoverable
              class="h-full flex flex-col p-6! gap-3 bg-white dark:bg-zinc-900/80 rounded-3xl border border-gray-100 dark:border-zinc-800 shadow-sm transition-all duration-300"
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
              >
                <RouterLink
                  :to="row.guideLink"
                  class="text-xs sm:text-sm font-semibold text-gray-500 dark:text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1"
                >
                  前往導覽
                </RouterLink>
              </div>
            </BaseCard>
          </li>
        </ul>
      </section>
    </div>
  </section>
</template>
