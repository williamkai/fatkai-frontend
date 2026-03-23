<script setup lang="ts">
withDefaults(
  defineProps<{
    hoverable?: boolean
    noPadding?: boolean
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
    :class="[hoverable ? 'hover:shadow-xl hover:-translate-y-1' : '', noPadding ? 'p-0' : 'p-6']"
  >
    <slot />
  </div>
</template>
