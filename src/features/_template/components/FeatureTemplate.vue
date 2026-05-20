<!--
  _template — scaffold for a feature item component.

  Rules:
    - Props in / emits out. No api.* calls. No ElMessage.
    - Sync validation warnings (ElMessage.warning) are OK if no async call involved.
-->
<script setup lang="ts">
import type { TemplateItem } from '../types'

const props = defineProps<{
  item: TemplateItem
  hoverable?: boolean
}>()

const emit = defineEmits<{
  (e: 'edit', item: TemplateItem): void
  (e: 'delete', id: number): void
}>()
</script>

<template>
  <div
    class="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-4"
  >
    <div class="flex items-center justify-between">
      <span class="font-bold text-gray-800 dark:text-gray-100">{{ props.item.title }}</span>
      <BaseCardActions @edit="emit('edit', props.item)" @delete="emit('delete', props.item.id)" />
    </div>
  </div>
</template>
