<script setup lang="ts">
import type { AnalyticsDataTab } from '../../types'

const props = defineProps<{
  modelValue: AnalyticsDataTab
  tabs: Array<{ key: AnalyticsDataTab; label: string; enabled: boolean }>
}>()

const emit = defineEmits<{
  'update:modelValue': [value: AnalyticsDataTab]
}>()

const handleClick = (tab: { key: AnalyticsDataTab; enabled: boolean }) => {
  if (!tab.enabled) return
  emit('update:modelValue', tab.key)
}
</script>

<template>
  <BaseCard>
    <div class="flex flex-wrap justify-center gap-2">
      <button
        v-for="tab in props.tabs"
        :key="tab.key"
        :disabled="!tab.enabled"
        class="px-4 py-2 rounded-xl text-sm font-bold transition-all border"
        :class="
          props.modelValue === tab.key
            ? 'bg-indigo-600 text-white border-indigo-600'
            : tab.enabled
              ? 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-indigo-50 dark:hover:bg-zinc-800'
              : 'bg-gray-100 dark:bg-zinc-800 text-gray-400 border-gray-200 dark:border-zinc-700 cursor-not-allowed'
        "
        type="button"
        @click="handleClick(tab)"
      >
        {{ tab.label }}
      </button>
    </div>
  </BaseCard>
</template>
