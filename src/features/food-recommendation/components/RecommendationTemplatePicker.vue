<script setup lang="ts">
import { MAX_SELECTED_TEMPLATES } from '../constants'
import type { ResolvedTemplatePreset } from '../types'

const props = defineProps<{
  presets: ResolvedTemplatePreset[]
  selectedKeys: string[]
  limitReached: boolean
}>()

const emit = defineEmits<{
  (e: 'toggle', key: string, checked: boolean): void
}>()

const isDisabled = (key: string): boolean => props.limitReached && !props.selectedKeys.includes(key)
</script>

<template>
  <section
    class="space-y-2 rounded-2xl bg-white dark:bg-zinc-900 p-4 shadow-sm"
    aria-label="搭配方式"
  >
    <h2 class="text-lg font-bold text-slate-800 dark:text-gray-100">搭配方式</h2>
    <p class="text-xs text-slate-500 dark:text-gray-400">
      勾選要比較的搭配方式，最多 {{ MAX_SELECTED_TEMPLATES }} 個
    </p>
    <div class="flex flex-wrap gap-x-4 gap-y-1">
      <el-checkbox
        v-for="preset in presets"
        :key="preset.key"
        :model-value="selectedKeys.includes(preset.key)"
        :disabled="isDisabled(preset.key)"
        @update:model-value="(checked) => emit('toggle', preset.key, checked === true)"
      >
        {{ preset.label }}
      </el-checkbox>
    </div>
    <p v-if="selectedKeys.length === 0" class="text-xs text-red-500 dark:text-red-400">
      請至少勾選一個搭配方式
    </p>
  </section>
</template>
