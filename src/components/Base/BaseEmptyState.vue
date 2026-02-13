<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    icon?: string
    title: string
    description?: string
    actionLabel?: string
    theme?: 'indigo' | 'orange'
  }>(),
  {
    theme: 'indigo',
  },
)

const emit = defineEmits<{
  (e: 'action'): void
}>()

const btnColorClass = computed(() =>
  props.theme === 'orange' ? 'text-orange-600' : 'text-indigo-600',
)
</script>

<template>
  <div
    class="py-20 text-center text-gray-400 bg-white dark:bg-zinc-800 rounded-xl dashed-border flex flex-col items-center justify-center"
  >
    <p v-if="icon" class="text-4xl mb-4 grayscale opacity-50">{{ icon }}</p>
    <p class="font-bold text-lg text-gray-600 dark:text-gray-300">{{ title }}</p>
    <p v-if="description" class="text-sm text-gray-400 mt-1">{{ description }}</p>

    <button
      v-if="actionLabel"
      @click="emit('action')"
      class="mt-4 font-bold hover:underline"
      :class="btnColorClass"
    >
      {{ actionLabel }}
    </button>
  </div>
</template>

<style scoped>
.dashed-border {
  background-image: url("data:image/svg+xml,%3csvg width='100%25' height='100%25' xmlns='http://www.w3.org/2000/svg'%3e%3crect width='100%25' height='100%25' fill='none' rx='12' ry='12' stroke='%239CA3AF40' stroke-width='2' stroke-dasharray='8%2c 8' stroke-dashoffset='0' stroke-linecap='square'/%3e%3c/svg%3e");
}
</style>
