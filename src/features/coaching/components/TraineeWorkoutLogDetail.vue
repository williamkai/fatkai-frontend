<script setup lang="ts">
import type { TraineeWorkoutSession, TraineeWorkoutSet } from '../types'

const props = defineProps<{
  visible: boolean
  log: TraineeWorkoutSession | null
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
}>()

interface ExerciseGroup {
  key: string
  name: string
  part: string | null
  sets: TraineeWorkoutSet[]
}

// 教練端的組數不含動作 id（動作是學員自己的 Fork），以名稱＋部位分組
const groups = computed<ExerciseGroup[]>(() => {
  const map = new Map<string, ExerciseGroup>()
  const sorted = [...(props.log?.sets ?? [])].sort((a, b) => a.set_order - b.set_order)
  for (const set of sorted) {
    const name = set.exercise_name ?? '（已刪除的動作）'
    const key = `${name}|${set.exercise_part ?? ''}`
    const group = map.get(key) ?? { key, name, part: set.exercise_part, sets: [] }
    group.sets.push(set)
    map.set(key, group)
  }
  return [...map.values()]
})
</script>

<template>
  <el-drawer
    :model-value="visible"
    :title="log?.title || '未命名訓練'"
    direction="rtl"
    size="100%"
    append-to-body
    class="w-full! md:w-125!"
    @update:model-value="(val: boolean) => emit('update:visible', val)"
  >
    <div v-if="log" class="space-y-4" data-test="trainee-log-detail">
      <p class="text-xs text-gray-500 dark:text-gray-400">
        總量 {{ log.total_volume }} kg
        <template v-if="log.duration_minutes !== null"> · {{ log.duration_minutes }} 分鐘</template>
      </p>
      <p
        v-if="log.note"
        class="text-sm rounded-xl bg-gray-100 dark:bg-zinc-800 p-3 whitespace-pre-wrap"
      >
        {{ log.note }}
      </p>

      <div v-for="group in groups" :key="group.key" class="space-y-1">
        <p class="font-bold text-sm dark:text-white">
          {{ group.name }}
          <span v-if="group.part" class="text-xs font-normal text-gray-400">{{ group.part }}</span>
        </p>
        <div
          v-for="set in group.sets"
          :key="set.set_order"
          class="flex gap-3 text-sm text-gray-600 dark:text-gray-300"
        >
          <span class="w-6 text-gray-400">{{ set.set_order }}</span>
          <span>{{ set.weight }} kg × {{ set.reps }}</span>
          <span v-if="set.rpe !== null" class="text-gray-400">RPE {{ set.rpe }}</span>
        </div>
      </div>
    </div>
  </el-drawer>
</template>
