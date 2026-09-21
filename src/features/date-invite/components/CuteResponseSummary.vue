<script setup lang="ts">
import GuestLocationOption from './GuestLocationOption.vue'
import { CUTE_CARD_CLASS, TIME_PERIOD_LABEL } from '../constants'
import type { GuestInviteLocation, TimeSlot } from '../types'

defineProps<{
  location: GuestInviteLocation | null
  timeSlots: TimeSlot[]
  message: string | null
  isSubmitting: boolean
}>()

const emit = defineEmits<{
  (e: 'restart'): void
  (e: 'edit'): void
  (e: 'decline'): void
}>()
</script>

<template>
  <div :class="CUTE_CARD_CLASS">
    <p class="font-bold text-pink-700 dark:text-pink-200 mb-3">你已經填寫過囉，這是你選的內容：</p>

    <GuestLocationOption v-if="location" :option="location" class="mb-4" />

    <div v-if="timeSlots.length" class="space-y-1 mb-4">
      <p
        v-for="slot in timeSlots"
        :key="slot.date + slot.period"
        class="text-sm text-gray-600 dark:text-gray-300"
      >
        {{ slot.date }} · {{ TIME_PERIOD_LABEL[slot.period] }}
      </p>
    </div>

    <p v-if="message" class="text-sm text-gray-600 dark:text-gray-300 mb-4 whitespace-pre-line">
      {{ message }}
    </p>

    <div class="flex flex-wrap items-center justify-between gap-2 mt-4">
      <el-button link :disabled="isSubmitting" @click="emit('decline')">這次不方便</el-button>
      <div class="flex gap-2">
        <el-button :disabled="isSubmitting" @click="emit('edit')">編輯</el-button>
        <el-button type="primary" :disabled="isSubmitting" @click="emit('restart')">
          重新填寫
        </el-button>
      </div>
    </div>
  </div>
</template>
