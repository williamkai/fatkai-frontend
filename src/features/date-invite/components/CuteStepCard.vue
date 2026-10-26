<script setup lang="ts">
import { CUTE_CARD_CLASS } from '../constants'
import type { DateInviteCuteStep } from '../types'

defineProps<{
  step: DateInviteCuteStep
  /** 在主流程（step >= 0）裡的順序位置；在拒絕挽留分支（step < 0）時傳 null，不顯示進度點 */
  stepIndex: number | null
  totalSteps: number
}>()
</script>

<template>
  <div :class="CUTE_CARD_CLASS">
    <div v-if="stepIndex !== null" class="flex items-center gap-1 mb-3">
      <span
        v-for="i in totalSteps"
        :key="i"
        class="h-1.5 rounded-full transition-all"
        :class="[
          i - 1 <= stepIndex ? 'bg-pink-400' : 'bg-gray-200 dark:bg-zinc-700',
          i - 1 === stepIndex ? 'w-6' : 'w-1.5',
        ]"
      />
    </div>

    <img
      v-if="step.image_url"
      :src="step.image_url"
      alt=""
      referrerpolicy="no-referrer"
      class="w-full h-auto max-h-96 object-contain rounded-xl mb-3"
    />

    <p
      v-if="step.text"
      class="whitespace-pre-line leading-relaxed text-pink-700 dark:text-pink-200"
    >
      {{ step.text }}
    </p>

    <div class="mt-4">
      <slot />
    </div>
  </div>
</template>
