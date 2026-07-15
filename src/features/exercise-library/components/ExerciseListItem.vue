<script setup lang="ts">
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import { resolveExercisePartIcon } from '../constants/exercisePartIcons'
import type { ExerciseItem } from '../types'

const props = defineProps<{
  exercise: ExerciseItem
  /** 未傳則依 exercise.part 自動對應圖示 */
  icon?: string
}>()

const apiBase = import.meta.env.VITE_API_BASE_URL || ''
const displayIcon = computed(() => {
  if (props.exercise.image_url) {
    if (
      props.exercise.image_url.startsWith('http://') ||
      props.exercise.image_url.startsWith('https://') ||
      props.exercise.image_url.startsWith('data:')
    ) {
      return props.exercise.image_url
    }
    return `${apiBase}${props.exercise.image_url}`
  }
  return props.icon ?? resolveExercisePartIcon(props.exercise.part)
})
const isIconImageUrl = computed(() => isIconImageUrlString(displayIcon.value))
const emit = defineEmits<{
  (e: 'edit', item: ExerciseItem): void
  (e: 'delete', id: number): void
}>()

const authStore = useAuthStore()
const canDelete = computed(() => {
  if (authStore.isAdmin) return true
  const myId = authStore.user?.id
  const creatorId = props.exercise.creator_id
  return myId != null && creatorId != null && creatorId === myId
})

const partColorClass = computed(() => {
  const p = props.exercise.part || ''
  if (p.includes('胸')) return 'bg-red-400'
  if (p.includes('背')) return 'bg-blue-400'
  if (p.includes('腿')) return 'bg-green-400'
  if (p.includes('肩')) return 'bg-amber-400'
  if (p.includes('手')) return 'bg-purple-400'
  if (p.includes('核心')) return 'bg-zinc-400'
  if (p.includes('有氧')) return 'bg-cyan-400'
  if (p.includes('全身')) return 'bg-emerald-400'
  return 'bg-orange-400'
})
</script>

<template>
  <BaseListItem>
    <template #prefix>
      <div
        class="w-10 h-10 rounded-full bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center text-lg relative overflow-hidden shrink-0"
      >
        <img
          v-if="isIconImageUrl"
          :src="displayIcon"
          alt=""
          class="h-full w-full object-contain p-0.5"
        />
        <span v-else>{{ displayIcon }}</span>
        <div
          :class="`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white dark:border-zinc-800 ${partColorClass}`"
        ></div>
      </div>
    </template>

    <div class="grid grid-cols-12 gap-4 items-center">
      <div class="col-span-12 sm:col-span-5">
        <div class="flex items-center gap-2">
          <h3 class="font-bold text-gray-900 dark:text-gray-100 truncate">
            {{ exercise.name }}
          </h3>
          <el-icon v-if="!exercise.is_public" class="text-amber-500 text-xs">
            <i-ep-lock />
          </el-icon>
        </div>
        <p class="text-xs text-gray-400">{{ exercise.exercise_type || '未分類器材' }}</p>
      </div>

      <div class="col-span-6 sm:col-span-3">
        <span
          class="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-gray-100 dark:bg-zinc-700 text-gray-500 dark:text-gray-300"
        >
          {{ exercise.part || '全身' }}
        </span>
      </div>

      <div class="col-span-6 sm:col-span-4 text-xs text-gray-400 truncate">
        {{ exercise.description || '無描述' }}
      </div>
    </div>

    <template #suffix>
      <BaseListActions
        :show-delete="canDelete"
        @edit="emit('edit', exercise)"
        @delete="emit('delete', exercise.id)"
      />
    </template>
  </BaseListItem>
</template>
