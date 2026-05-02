<script setup lang="ts">
export type WorkoutAnalyticsSubTabKey = 'summary' | 'trend'

const SUB_TABS: ReadonlyArray<{ key: WorkoutAnalyticsSubTabKey; label: string }> = [
  { key: 'summary', label: '總覽' },
  { key: 'trend', label: '圖表' },
]

const props = defineProps<{
  modelValue: WorkoutAnalyticsSubTabKey
}>()

const emit = defineEmits<{
  'update:modelValue': [value: WorkoutAnalyticsSubTabKey]
}>()
</script>

<template>
  <BaseCard>
    <div class="flex justify-center gap-2">
      <button
        v-for="subTab in SUB_TABS"
        :key="subTab.key"
        type="button"
        class="px-3 py-1.5 rounded-lg text-sm font-bold border transition-all"
        :class="
          props.modelValue === subTab.key
            ? 'bg-indigo-600 text-white border-indigo-600'
            : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700'
        "
        @click="emit('update:modelValue', subTab.key)"
      >
        {{ subTab.label }}
      </button>
    </div>
  </BaseCard>
</template>
