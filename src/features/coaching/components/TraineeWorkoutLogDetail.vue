<script setup lang="ts">
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import type { TraineeWorkoutSession } from '../types'
import TrainingExerciseHeader from './TrainingExerciseHeader.vue'
import {
  groupTraineeExercises,
  type TraineeExerciseGroup,
} from '../utils/traineeWorkoutPresentation'

const props = defineProps<{
  visible: boolean
  log: TraineeWorkoutSession | null
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
}>()

const groups = computed<TraineeExerciseGroup[]>(() => groupTraineeExercises(props.log?.sets ?? []))
</script>

<template>
  <el-drawer
    :model-value="visible"
    :title="log?.title || '未命名訓練'"
    direction="rtl"
    size="100%"
    append-to-body
    class="text-center coaching-drawer w-full! sm:w-150!"
    @update:model-value="(val: boolean) => emit('update:visible', val)"
  >
    <div v-if="log" class="space-y-5" data-test="trainee-log-detail">
      <div
        class="rounded-3xl bg-linear-to-br from-indigo-600 to-violet-600 p-5 text-white shadow-sm"
      >
        <p class="text-xs font-bold text-indigo-100 text-center">
          {{ toTpeCalendarDateYmd(log.start_time) }} · 訓練紀錄
        </p>
        <div class="mt-4 grid grid-cols-3 gap-2 text-center">
          <div>
            <p class="font-mono text-2xl font-black">{{ groups.length }}</p>
            <p class="mt-1 text-xs text-indigo-100">動作 / {{ log.sets.length }} 組</p>
          </div>
          <div>
            <p class="break-words font-mono text-2xl font-black">{{ log.total_volume }}</p>
            <p class="mt-1 text-xs text-indigo-100">總訓練量 kg</p>
          </div>
          <div>
            <p class="font-mono text-2xl font-black">{{ log.duration_minutes ?? '—' }}</p>
            <p class="mt-1 text-xs text-indigo-100">訓練分鐘</p>
          </div>
        </div>
      </div>

      <div
        v-if="log.note"
        class="rounded-2xl border border-gray-100 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-800"
      >
        <h3 class="mb-2 text-xs font-bold text-gray-400">訓練備註</h3>
        <p
          class="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700 dark:text-gray-200"
        >
          {{ log.note }}
        </p>
      </div>

      <h3 class="px-1 text-center text-sm font-bold text-gray-700 dark:text-gray-200">訓練動作</h3>
      <article
        v-for="(group, index) in groups"
        :key="group.key"
        class="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-800"
      >
        <TrainingExerciseHeader
          :index="index"
          :name="group.name"
          :part="group.part"
          :set-count="group.sets.length"
        >
          <template #image>
            <div
              class="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white text-3xl ring-1 ring-gray-100 dark:bg-zinc-800 dark:ring-zinc-700"
            >
              <el-image
                v-if="group.isImage"
                :src="group.image"
                loading="lazy"
                decoding="async"
                :preview-src-list="[group.image]"
                preview-teleported
                fit="contain"
                :alt="group.name"
                class="h-full w-full p-1"
              >
                <template #placeholder
                  ><span
                    class="block h-full w-full animate-pulse bg-indigo-50 dark:bg-indigo-900/40"
                /></template>
                <template #error
                  ><span class="flex h-full w-full items-center justify-center text-3xl"
                    >💪</span
                  ></template
                >
              </el-image>
              <span v-else>{{ group.image }}</span>
            </div>
          </template>
        </TrainingExerciseHeader>
        <div class="p-3">
          <table class="w-full table-fixed text-center text-xs sm:text-sm">
            <caption class="sr-only">
              {{
                group.name
              }}
              的訓練組數
            </caption>
            <thead>
              <tr class="text-[10px] text-gray-400">
                <th class="w-1/6 py-2">組</th>
                <th class="py-2">重量 kg</th>
                <th class="py-2">次數</th>
                <th class="py-2">RPE</th>
                <th class="py-2">組休 秒</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(set, setIndex) in group.sets"
                :key="set.set_order"
                class="border-t border-gray-100 dark:border-zinc-700"
              >
                <td class="py-3">
                  <span
                    class="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 font-bold text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300"
                    >{{ setIndex + 1 }}</span
                  >
                </td>
                <td
                  class="break-words px-1 py-3 font-mono font-bold text-gray-800 dark:text-gray-200"
                >
                  {{ set.weight }}
                </td>
                <td class="py-3 font-mono font-bold text-gray-800 dark:text-gray-200">
                  {{ set.reps }}
                </td>
                <td class="py-3 font-mono text-gray-500 dark:text-gray-400">
                  {{ set.rpe ?? '—' }}
                </td>
                <td class="py-3 font-mono text-gray-500 dark:text-gray-400">
                  {{ set.rest_seconds ?? '—' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>
      <p v-if="groups.length === 0" class="py-8 text-center text-sm text-gray-400">
        此筆訓練沒有動作明細
      </p>
    </div>
  </el-drawer>
</template>

<style src="../styles/coaching.css"></style>
