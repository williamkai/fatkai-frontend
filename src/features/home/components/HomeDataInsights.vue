<script setup lang="ts">
interface DataInsight {
  key: string
  title: string
  question: string
  icon: string
}

const insights: DataInsight[] = [
  {
    key: 'calorie-trend',
    title: '熱量趨勢',
    question: '每天平均吃多少？',
    icon: '/images/analytics/metrics.png',
  },
  {
    key: 'weight-trend',
    title: '體重變化',
    question: '最近到底有沒有瘦？',
    icon: '/images/body-metric/weight-scale.png',
  },
  {
    key: 'training-growth',
    title: '訓練成長',
    question: '重量是不是一直在進步？',
    icon: '/images/library/exercise/fullbody.png',
  },
  {
    key: 'spending-analysis',
    title: '花費分析',
    question: '錢都花去哪裡了？',
    icon: '/images/finance/analytics.png',
  },
]
</script>

<template>
  <section class="mt-16 sm:mt-20 xl:mt-24 space-y-10 sm:space-y-12 max-w-6xl xl:max-w-7xl mx-auto">
    <div class="text-center space-y-3 px-2">
      <h2
        class="text-2xl sm:text-3xl xl:text-4xl font-black tracking-tight text-gray-950 dark:text-white"
      >
        我想...用好用的工具
      </h2>
      <p
        class="text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto leading-relaxed"
      >
        減肥人之每天測量體重，可以計算每天需要的bmr跟tdee且動態計算設定目標營養素...
        補充一下：花費分析是理財功能部分，放這邊感覺不適合但先這樣囉 哇哈哈
      </p>
    </div>

    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
      <BaseCard
        v-for="insight in insights"
        :key="insight.key"
        class="p-5 sm:p-6! flex flex-col items-center h-full text-center gap-3 border border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm hover:shadow-indigo-500/5 dark:hover:shadow-indigo-500/10 transition-all duration-300 rounded-3xl"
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
      </BaseCard>
    </div>
  </section>
</template>
