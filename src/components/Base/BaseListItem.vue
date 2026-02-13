<script setup lang="ts">
// 這個元件不需要任何 props，純粹做佈局容器
</script>

<template>
  <div
    class="group relative bg-white dark:bg-zinc-800 border-b border-gray-100 dark:border-zinc-700 hover:bg-gray-50 dark:hover:bg-zinc-700/50 transition-colors duration-200 first:rounded-t-xl last:rounded-b-xl last:border-0"
  >
    <div class="flex items-center p-4 gap-4">
      <div v-if="$slots.prefix" class="shrink-0 relative">
        <slot name="prefix" />
      </div>

      <div class="flex-1 min-w-0">
        <slot />
      </div>

      <div v-if="$slots.suffix" class="shrink-0 flex items-center">
        <slot name="suffix" />
      </div>
    </div>
  </div>
</template>
