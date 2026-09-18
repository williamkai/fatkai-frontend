<script setup lang="ts">
export type DateInviteTab = 'invites' | 'locations'

const props = defineProps<{
  modelValue: DateInviteTab
}>()

const emit = defineEmits<{
  'update:modelValue': [value: DateInviteTab]
}>()

const tabs: Array<{ key: DateInviteTab; label: string }> = [
  { key: 'invites', label: '約會邀請' },
  { key: 'locations', label: '地點庫' },
]
</script>

<template>
  <BaseCard>
    <div class="flex flex-wrap justify-center gap-2">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        class="px-4 py-2 rounded-xl text-sm font-bold transition-all border"
        :class="
          props.modelValue === tab.key
            ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-500/20'
            : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-indigo-50 dark:hover:bg-zinc-800 hover:border-indigo-400'
        "
        @click="emit('update:modelValue', tab.key)"
      >
        {{ tab.label }}
      </button>
    </div>
  </BaseCard>
</template>
