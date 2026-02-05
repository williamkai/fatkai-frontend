<script setup lang="ts">
import { computed } from 'vue'
import type { ExerciseItem } from '@/api/exercise'
import { Lock } from '@element-plus/icons-vue'
import CardActions from '@/components/Base/CardActions.vue'

const props = defineProps<{ exercise: ExerciseItem }>()
const emit = defineEmits<{
  (e: 'edit', item: ExerciseItem): void
  (e: 'delete', id: number): void
}>()

// 部位顏色映射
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
</script>

<template>
  <div
    class="group relative bg-white dark:bg-zinc-800 rounded-2xl border border-gray-100 dark:border-zinc-700 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden"
  >
    <div :class="`h-20 bg-gradient-to-r ${gradientClass} relative p-4 flex items-start gap-2`">
      <span
        class="bg-white/20 backdrop-blur-md text-white px-2 py-0.5 rounded text-[10px] font-bold tracking-wider shadow-sm"
      >
        {{ exercise.part || '全身' }}
      </span>

      <span
        v-if="isPrivate"
        class="bg-black/20 backdrop-blur-md text-white px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 shadow-sm"
      >
        <el-icon><Lock /></el-icon>
      </span>
    </div>

    <div class="p-5 pt-8 flex-1 flex flex-col relative">
      <div
        class="absolute -top-6 left-5 w-12 h-12 bg-white dark:bg-zinc-800 rounded-xl shadow-md flex items-center justify-center text-2xl border-2 border-white dark:border-zinc-700 z-10"
      >
        💪
      </div>

      <div class="mb-3">
        <h3
          class="font-bold text-gray-900 dark:text-gray-100 text-lg leading-tight line-clamp-1"
          :title="exercise.name"
        >
          {{ exercise.name }}
        </h3>
        <p class="text-xs text-gray-400 font-medium mt-1">
          {{ exercise.type || '自由重量' }}
        </p>
      </div>

      <div class="mt-auto">
        <div
          v-if="exercise.description"
          class="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-zinc-900/50 p-2.5 rounded-xl line-clamp-2 min-h-[44px] leading-relaxed border border-gray-50 dark:border-zinc-800"
        >
          {{ exercise.description }}
        </div>
        <div v-else class="text-xs text-gray-300 italic p-2.5 min-h-[44px] flex items-center">
          暫無筆記...
        </div>
      </div>
    </div>

    <CardActions
      class="top-3 right-3"
      @edit="emit('edit', exercise)"
      @delete="emit('delete', exercise.id)"
    />
  </div>
</template>
