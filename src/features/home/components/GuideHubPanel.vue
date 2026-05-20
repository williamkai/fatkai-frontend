<script setup lang="ts">
import { guideHubLinks, normalizeGuidePath } from '../data/guideModules'

const props = defineProps<{
  /** 目前路由 path */
  currentPath: string
}>()

const normalizedCurrent = computed(() => normalizeGuidePath(props.currentPath))
</script>

<template>
  <div class="mt-3 border-t border-gray-100 pt-3 dark:border-zinc-800" aria-label="切換指南篇別">
    <p
      class="mb-2 text-center text-xs font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500"
    >
      各功能導覽
    </p>
    <ul class="space-y-1 text-sm">
      <li v-for="link in guideHubLinks" :key="link.path">
        <RouterLink
          :to="link.path"
          class="block truncate rounded-lg px-2 py-1.5 transition-colors"
          :class="
            normalizeGuidePath(link.path) === normalizedCurrent
              ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
              : 'text-gray-600 hover:bg-gray-50 hover:text-indigo-600 dark:text-gray-400 dark:hover:bg-zinc-800/80 dark:hover:text-indigo-400'
          "
        >
          {{ link.text }}
        </RouterLink>
      </li>
    </ul>
  </div>
</template>
