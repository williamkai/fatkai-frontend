<script setup lang="ts">
import type { GuestInviteLocation } from '../types'
import { safeHttpUrl } from '../utils/safeHttpUrl'

defineProps<{
  option: GuestInviteLocation
}>()
</script>

<template>
  <div class="flex items-start gap-3 min-w-0 w-full whitespace-normal">
    <img
      v-if="option.location.image_url"
      :src="option.location.image_url"
      alt=""
      referrerpolicy="no-referrer"
      class="h-14 w-14 rounded-lg object-cover border border-gray-200 dark:border-zinc-700 shrink-0"
    />
    <div class="min-w-0 flex-1">
      <p class="font-bold break-words">{{ option.location.name }}</p>
      <p v-if="option.location.address" class="text-xs text-gray-400 break-words">
        {{ option.location.address }}
      </p>
      <a
        v-if="safeHttpUrl(option.location.map_url)"
        :href="safeHttpUrl(option.location.map_url)"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center gap-1 text-xs text-indigo-500 hover:underline mt-1"
        @click.stop
      >
        <el-icon><i-ep-map-location /></el-icon>
        查看地圖
      </a>
      <p v-if="option.custom_message" class="text-xs text-gray-500 mt-1 break-words">
        {{ option.custom_message }}
      </p>
    </div>
  </div>
</template>
