<script setup lang="ts">
import { DATA_INSIGHTS, type DataInsight } from '../data/insightTours'
import GuideLink from './GuideLink.vue'
import HomeInsightTourDialog from './HomeInsightTourDialog.vue'

const activeInsight = ref<DataInsight | null>(null)
const isTourVisible = ref(false)

const openTour = (insight: DataInsight): void => {
  activeInsight.value = insight
  isTourVisible.value = true
}
</script>

<template>
  <section
    id="features"
    class="scroll-mt-28 mt-16 sm:mt-20 xl:mt-24 space-y-10 sm:space-y-12 max-w-6xl xl:max-w-7xl mx-auto"
  >
    <div class="text-center space-y-3 px-2">
      <h2
        class="text-2xl sm:text-3xl xl:text-4xl font-black tracking-tight text-gray-950 dark:text-white"
      >
        能幫你做什麼
      </h2>
      <p
        class="text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto leading-relaxed"
      >
        不用一次做到完美，每天留下幾筆紀錄，慢慢累積成屬於自己的數據。點卡片看看實際怎麼用。
      </p>
    </div>

    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
      <div
        v-for="insight in DATA_INSIGHTS"
        :key="insight.key"
        class="group flex flex-col h-full border border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-indigo-200 dark:hover:border-indigo-900 hover:shadow-indigo-500/10 transition-all duration-300 rounded-3xl"
      >
        <button
          type="button"
          class="p-5 sm:p-6 pb-3 flex flex-1 flex-col items-center text-center gap-3 rounded-t-3xl cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          :aria-label="`${insight.title}：查看功能導覽`"
          @click="openTour(insight)"
        >
          <span
            class="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950/60"
            aria-hidden="true"
          >
            <img :src="insight.icon" alt="" class="w-8 h-8 object-contain" width="32" height="32" />
          </span>
          <h3 class="text-base font-extrabold text-gray-950 dark:text-white">
            {{ insight.title }}
          </h3>
          <p class="text-sm text-gray-600 dark:text-gray-400">
            {{ insight.question }}
          </p>
          <span
            class="mt-auto pt-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 opacity-80 group-hover:opacity-100 transition-opacity"
            aria-hidden="true"
          >
            看看怎麼用 →
          </span>
        </button>
        <div
          v-if="insight.guideType"
          class="mx-5 sm:mx-6 py-3 flex justify-center border-t border-gray-50 dark:border-zinc-800/50"
        >
          <GuideLink
            :type="insight.guideType"
            :fallback="insight.guideRoute ?? null"
            :aria-label="`${insight.title}：直接看文章`"
            class="text-xs font-semibold text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            直接看文章
          </GuideLink>
        </div>
      </div>
    </div>

    <HomeInsightTourDialog v-model:visible="isTourVisible" :insight="activeInsight" />
  </section>
</template>
