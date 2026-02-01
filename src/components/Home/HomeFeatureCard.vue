<script setup lang="ts">
// 定義這個卡片需要什麼資料
defineProps<{
  icon: string
  title: string
  desc: string
  color: string
}>()
</script>

<template>
  <div
    class="p-8 bg-white rounded-3xl shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 border border-gray-100 dark:bg-zinc-800 dark:border-zinc-700"
  >
    <div :class="`w-14 h-14 ${color} rounded-2xl flex items-center justify-center mb-6 text-3xl`">
      {{ icon }}
    </div>

    <h3 class="text-xl font-bold mb-3 dark:text-white">
      {{ title }}
    </h3>

    <p class="text-gray-500 text-sm leading-relaxed dark:text-gray-400">
      {{ desc }}
    </p>
  </div>
</template>
