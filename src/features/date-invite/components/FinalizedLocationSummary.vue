<script setup lang="ts">
import type { Location } from '../types'
import { safeHttpUrl } from '../utils/safeHttpUrl'

defineProps<{
  location: Location | null
}>()
</script>

<template>
  <div v-if="location" class="flex items-start gap-3 mt-1">
    <img
      v-if="location.image_url"
      :src="location.image_url"
      alt=""
      referrerpolicy="no-referrer"
      class="h-14 w-14 rounded-lg object-cover border border-gray-200 dark:border-zinc-700 shrink-0"
    />
    <div>
      <p class="font-bold">{{ location.name }}</p>
      <p v-if="location.address" class="text-sm text-gray-400">{{ location.address }}</p>
      <a
        v-if="safeHttpUrl(location.map_url)"
        :href="safeHttpUrl(location.map_url)"
        target="_blank"
        rel="noopener"
        class="text-sm text-indigo-500 underline"
      >
        在地圖中開啟
      </a>
    </div>
  </div>
</template>
