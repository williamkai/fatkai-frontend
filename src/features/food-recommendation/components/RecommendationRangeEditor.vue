<script setup lang="ts">
import { RANGE_MODE_LABELS, RANGE_NUTRIENTS } from '../constants'
import type { RangeInputs, RangeMode, RangeNutrient } from '../types'

defineProps<{
  inputs: RangeInputs
  errors: Partial<Record<RangeNutrient, string>>
  depleted: Record<RangeNutrient, boolean>
}>()

const emit = defineEmits<{
  (e: 'update:mode', nutrient: RangeNutrient, mode: RangeMode): void
  (e: 'update:bound', nutrient: RangeNutrient, bound: 'min' | 'max', value: number | null): void
}>()

const modes = Object.keys(RANGE_MODE_LABELS) as RangeMode[]
</script>

<template>
  <section
    class="space-y-3 rounded-2xl bg-white dark:bg-zinc-900 p-4 shadow-sm"
    aria-label="營養範圍"
  >
    <h2 class="text-lg font-bold text-slate-800 dark:text-gray-100">營養範圍</h2>
    <p class="text-xs text-slate-500 dark:text-gray-400">
      範圍為整組搭配的整包加總；選好模式後仍可自行修改數字，留空代表不設界限
    </p>

    <div v-for="nutrient in RANGE_NUTRIENTS" :key="nutrient.key" class="space-y-1">
      <div class="flex flex-wrap items-center gap-3">
        <span class="w-14 font-bold text-slate-700 dark:text-gray-200">{{ nutrient.label }}</span>
        <el-radio-group
          :model-value="inputs[nutrient.key].mode"
          size="small"
          @update:model-value="(mode) => emit('update:mode', nutrient.key, mode as RangeMode)"
        >
          <el-radio-button v-for="mode in modes" :key="mode" :value="mode">
            {{ RANGE_MODE_LABELS[mode] }}
          </el-radio-button>
        </el-radio-group>
      </div>

      <div
        v-if="inputs[nutrient.key].mode !== 'none'"
        class="flex items-center gap-2 pl-0 sm:pl-17"
      >
        <el-input-number
          :model-value="inputs[nutrient.key].min"
          :min="0"
          :controls="false"
          placeholder="下限"
          class="w-28!"
          :aria-label="`${nutrient.label}下限`"
          @update:model-value="(v) => emit('update:bound', nutrient.key, 'min', v ?? null)"
        />
        <span class="text-slate-400">～</span>
        <el-input-number
          :model-value="inputs[nutrient.key].max"
          :min="0"
          :controls="false"
          placeholder="上限"
          class="w-28!"
          :aria-label="`${nutrient.label}上限`"
          @update:model-value="(v) => emit('update:bound', nutrient.key, 'max', v ?? null)"
        />
        <span class="text-sm text-slate-500 dark:text-gray-400">{{ nutrient.unit }}</span>
      </div>

      <p v-if="errors[nutrient.key]" class="text-sm text-red-600 dark:text-red-400" role="alert">
        {{ errors[nutrient.key] }}
      </p>
      <p v-else-if="depleted[nutrient.key]" class="text-sm text-slate-500 dark:text-gray-400">
        今天已達標，下限設為 0
      </p>
    </div>
  </section>
</template>
