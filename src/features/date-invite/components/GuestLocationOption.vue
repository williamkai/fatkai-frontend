<script setup lang="ts">
import type { GuestInviteLocation } from '../types'
import { safeHttpUrl } from '../utils/safeHttpUrl'

defineProps<{
  option: GuestInviteLocation
}>()
</script>

<template>
  <div class="flex items-start gap-3 min-w-0 w-full whitespace-normal">
    <!-- 縮圖會裁切成正方形，點一下在新分頁開完整原圖 -->
    <a
      v-if="safeHttpUrl(option.location.image_url)"
      :href="safeHttpUrl(option.location.image_url)"
      target="_blank"
      rel="noopener noreferrer"
      class="shrink-0"
      @click.stop
    >
      <img
        :src="safeHttpUrl(option.location.image_url)"
        alt=""
        referrerpolicy="no-referrer"
        class="h-14 w-14 rounded-lg object-cover border border-gray-200 dark:border-zinc-700"
      />
    </a>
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
