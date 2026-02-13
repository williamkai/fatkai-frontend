<script setup lang="ts">
// src/components/Base/BaseCard.vue

// 接收一個選填的 props，讓外部可以決定是否要 hover 效果
// 有些卡片可能只是純展示，不需要浮起來
withDefaults(
  defineProps<{
    hoverable?: boolean
    noPadding?: boolean // 是否要移除預設的 padding (例如 FoodCard 有滿版圖片頭，就需要移除)
  }>(),
  {
    hoverable: true,
    noPadding: false,
  },
)
</script>

<template>
  <div
    class="bg-white dark:bg-zinc-800 rounded-2xl border border-gray-100 dark:border-zinc-700 shadow-sm transition-all duration-300 overflow-hidden"
    :class="[
      hoverable ? 'hover:shadow-xl hover:-translate-y-1' : '',
      noPadding ? 'p-0' : 'p-6', // 預設給 padding，但允許外部關掉
    ]"
  >
    <slot />
  </div>
</template>
