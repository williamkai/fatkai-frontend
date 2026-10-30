<script setup lang="ts">
import type { GuestLocation } from '../types'
import { safeHttpUrl } from '../utils/safeHttpUrl'

defineProps<{
  location: GuestLocation | null
}>()
</script>

<template>
  <div v-if="location" class="flex items-start gap-3 mt-1">
    <!-- 縮圖會裁切成正方形，點一下在新分頁開完整原圖 -->
    <a
      v-if="safeHttpUrl(location.image_url)"
      :href="safeHttpUrl(location.image_url)"
      target="_blank"
      rel="noopener noreferrer"
      class="shrink-0"
    >
      <img
        :src="safeHttpUrl(location.image_url)"
        alt=""
        referrerpolicy="no-referrer"
        class="h-14 w-14 rounded-lg object-cover border border-gray-200 dark:border-zinc-700"
      />
    </a>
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
