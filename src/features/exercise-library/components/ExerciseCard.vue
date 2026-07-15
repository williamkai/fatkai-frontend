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

const getPartColor = (part: string | null) => {
  const map: Record<string, string> = {
    胸: 'from-rose-400 to-red-500',
    背: 'from-sky-400 to-blue-600',
    腿: 'from-emerald-400 to-green-600',
    肩: 'from-amber-400 to-orange-500',
    手: 'from-purple-400 to-violet-600',
    核心: 'from-gray-400 to-zinc-600',
  }
  if (!part) return 'from-gray-400 to-gray-500'
  for (const key in map) {
    if (part.includes(key)) return map[key]
  }
  return 'from-orange-400 to-pink-500'
}

const gradientClass = computed(() => getPartColor(props.exercise.part))
const isPrivate = computed(() => !props.exercise.is_public)

const authStore = useAuthStore()
const canDelete = computed(() => {
  if (authStore.isAdmin) return true
  const myId = authStore.user?.id
  const creatorId = props.exercise.creator_id
  return myId != null && creatorId != null && creatorId === myId
})
</script>

<template>
  <BaseCard no-padding class="flex flex-col h-full group relative">
    <div :class="`h-20 bg-linear-to-r ${gradientClass} relative p-4 flex items-start gap-2`">
      <span
        class="bg-white/20 backdrop-blur-md text-white px-2 py-0.5 rounded text-[10px] font-bold tracking-wider shadow-sm"
      >
        {{ exercise.part || '全身' }}
      </span>

      <span
        v-if="isPrivate"
        class="bg-black/20 backdrop-blur-md text-white px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 shadow-sm"
      >
        <el-icon><i-ep-lock /></el-icon>
      </span>
    </div>

    <div class="p-5 pt-8 flex-1 flex flex-col relative">
      <div
        class="absolute -top-6 left-5 w-12 h-12 bg-white dark:bg-zinc-800 rounded-xl shadow-md flex items-center justify-center text-2xl border-2 border-white dark:border-zinc-700 z-10 overflow-hidden"
      >
        <img
          v-if="isIconImageUrl"
          :src="displayIcon"
          alt=""
          class="h-full w-full object-contain p-1"
        />
        <span v-else>{{ displayIcon }}</span>
      </div>

      <div class="mb-3">
        <h3
          class="font-bold text-gray-900 dark:text-gray-100 text-lg leading-tight line-clamp-1"
          :title="exercise.name"
        >
          {{ exercise.name }}
        </h3>
        <p class="text-xs text-gray-400 font-medium mt-1">
          {{ exercise.exercise_type || '自由重量' }}
        </p>
      </div>

      <div class="mt-auto">
        <div
          v-if="exercise.description"
          class="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-zinc-900/50 p-2.5 rounded-xl line-clamp-2 min-h-11 leading-relaxed border border-gray-50 dark:border-zinc-800"
        >
          {{ exercise.description }}
        </div>
        <div v-else class="text-xs text-gray-300 italic p-2.5 min-h-11 flex items-center">
          暫無筆記...
        </div>
      </div>
    </div>

    <BaseCardActions
      class="top-3 right-3"
      :show-delete="canDelete"
      @edit="emit('edit', exercise)"
      @delete="emit('delete', exercise.id)"
    />
  </BaseCard>
</template>
