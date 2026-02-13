<script setup lang="ts">
import BaseCard from '@/components/Base/BaseCard.vue'
// 定義這個卡片需要什麼資料
defineProps<{
  icon: string
  title: string
  desc: string
  color: string
}>()
</script>
<template>
  <BaseCard class="h-full">
    <div :class="`w-14 h-14 ${color} rounded-2xl flex items-center justify-center mb-6 text-3xl`">
      {{ icon }}
    </div>

    <h3 class="text-xl font-bold mb-3 dark:text-white">
      {{ title }}
    </h3>

    <p class="text-gray-500 text-sm leading-relaxed dark:text-gray-400">
      {{ desc }}
    </p>
  </BaseCard>
</template>
