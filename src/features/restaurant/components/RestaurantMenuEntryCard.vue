<script setup lang="ts">
import { resolveApiUrl } from '@/core/utils/url'
import type { CustomerMenuEntryRead } from '../types'
import { customerMenuEntryStatus } from '../utils/customerMenu'

const props = defineProps<{
  entry: CustomerMenuEntryRead
  quantity: number
  maxQuantity: number
  blockReason: string | null
  disabled: boolean
  resetKey?: number
}>()
const emit = defineEmits<{ (e: 'update:quantity', quantity: number): void }>()
const status = computed<string>(() => customerMenuEntryStatus(props.entry))
/** 狀態列已說明的原因（已停止供應、未選時的已售完）不在控制下方重複 */
const hint = computed<string | null>(() => {
  const reason = props.blockReason
  if (!reason || reason === status.value) return null
  if (props.quantity === 0 && status.value === '已售完' && reason === '可用量已全部選完')
    return null
  return reason
})
function updateQuantity(value: number | undefined): void {
  if (value !== undefined) emit('update:quantity', value)
}
</script>

<template>
  <article
    class="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900"
  >
    <el-image
      v-if="entry.image_url"
      :src="resolveApiUrl(entry.image_url)"
      :alt="`${entry.name} 的代表圖片`"
      fit="cover"
      class="h-44 w-full"
    >
      <template #error>
        <div
          class="flex h-44 items-center justify-center bg-gray-100 text-4xl dark:bg-zinc-800"
          aria-label="圖片無法載入"
        >
          🍱
        </div>
      </template>
      <template #placeholder>
        <div
          class="flex h-44 items-center justify-center bg-gray-100 text-4xl dark:bg-zinc-800"
          aria-label="圖片載入中"
        >
          🍱
        </div>
      </template>
    </el-image>
    <div
      v-else
      class="flex h-44 items-center justify-center bg-gray-100 text-4xl dark:bg-zinc-800"
      aria-label="無圖片"
    >
      🍱
    </div>
    <div class="flex min-w-0 flex-col gap-3 p-4">
      <div class="flex min-w-0 items-start justify-between gap-2">
        <h3 class="min-w-0 break-all text-lg font-bold text-gray-900 dark:text-white">
          {{ entry.name }}
        </h3>
        <span class="shrink-0 font-bold text-orange-700 dark:text-orange-300"
          >${{ entry.price }}</span
        >
      </div>
      <p v-if="entry.description" class="break-all text-sm text-gray-600 dark:text-gray-300">
        {{ entry.description }}
      </p>
      <div
        class="flex flex-wrap gap-x-3 gap-y-1 text-sm text-gray-600 dark:text-gray-300"
        aria-label="每份營養素"
      >
        <span>熱量 {{ entry.calories.toFixed(1) }} kcal</span>
        <span>蛋白質 {{ entry.protein.toFixed(2) }} g</span>
        <span>脂肪 {{ entry.fat.toFixed(2) }} g</span>
        <span>碳水 {{ entry.carbohydrates.toFixed(2) }} g</span>
        <span>鈉 {{ entry.sodium }} mg</span>
      </div>
      <p class="font-semibold text-orange-700 dark:text-orange-300">
        {{ status }}
        <span v-if="quantity > 0">．已選 {{ quantity }} 份</span>
      </p>
      <el-button
        v-if="quantity === 0"
        type="primary"
        :disabled="disabled || maxQuantity <= 0 || !!blockReason"
        @click="emit('update:quantity', 1)"
        >加入</el-button
      >
      <el-input-number
        v-else
        :key="`${quantity}:${disabled}:${resetKey}`"
        :model-value="quantity"
        :min="0"
        :max="maxQuantity"
        :step="1"
        :precision="0"
        :disabled="disabled"
        aria-label="選擇份數"
        @change="updateQuantity"
      />
      <p v-if="hint" class="text-sm text-gray-600 dark:text-gray-300">{{ hint }}</p>
    </div>
  </article>
</template>
