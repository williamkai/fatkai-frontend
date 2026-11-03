<script setup lang="ts">
import { resolveApiUrl } from '@/core/utils/url'
import type { CustomerMenuEntryRead } from '../types'
import { customerMenuEntryStatus } from '../utils/customerMenu'

defineProps<{ entry: CustomerMenuEntryRead }>()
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
        {{ customerMenuEntryStatus(entry) }}
      </p>
    </div>
  </article>
</template>
