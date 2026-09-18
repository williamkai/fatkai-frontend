<script setup lang="ts">
import type { InviteLocationInput, Location } from '../types'

const props = defineProps<{
  modelValue: InviteLocationInput[]
  options: Location[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: InviteLocationInput[]): void
}>()

function isChecked(locationId: number): boolean {
  return props.modelValue.some((item) => item.location_id === locationId)
}

function toggle(locationId: number, checked: boolean): void {
  if (checked) {
    emit('update:modelValue', [
      ...props.modelValue,
      { location_id: locationId, custom_message: '' },
    ])
  } else {
    emit(
      'update:modelValue',
      props.modelValue.filter((item) => item.location_id !== locationId),
    )
  }
}

function updateMessage(locationId: number, message: string): void {
  emit(
    'update:modelValue',
    props.modelValue.map((item) =>
      item.location_id === locationId ? { ...item, custom_message: message } : item,
    ),
  )
}
</script>

<template>
  <div class="space-y-3">
    <p v-if="options.length === 0" class="text-sm text-gray-400">
      還沒有地點庫項目，請先到地點庫新增
    </p>
    <div
      v-for="location in options"
      :key="location.id"
      class="border border-gray-200 dark:border-zinc-700 rounded-xl p-3"
    >
      <el-checkbox
        class="w-full! items-start!"
        :model-value="isChecked(location.id)"
        @update:model-value="(val) => toggle(location.id, !!val)"
      >
        <div class="flex items-start gap-2 min-w-0 whitespace-normal">
          <img
            v-if="location.image_url"
            :src="location.image_url"
            alt=""
            class="h-8 w-8 rounded-lg object-cover border border-gray-200 dark:border-zinc-700 shrink-0"
          />
          <div class="min-w-0">
            <p class="font-bold break-words">{{ location.name }}</p>
            <p v-if="location.address" class="text-xs text-gray-400 break-words">
              {{ location.address }}
            </p>
          </div>
        </div>
      </el-checkbox>
      <el-input
        v-if="isChecked(location.id)"
        :model-value="
          modelValue.find((item) => item.location_id === location.id)?.custom_message ?? ''
        "
        placeholder="選中此地點時想額外說的話（選填）"
        maxlength="1000"
        class="mt-2"
        @update:model-value="(val) => updateMessage(location.id, val)"
      />
    </div>
  </div>
</template>
