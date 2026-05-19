<script setup lang="ts">
import type { InsightsEnergySummary } from '../../types'

const props = defineProps<{
  energy: InsightsEnergySummary
  /** 區間末 LOCF BMR，供參考列顯示 */
  locfBmrKcal?: number | null
}>()

const track = computed(() => props.energy.adjusted ?? props.energy.recorded)

const fmt = (val: number | null | undefined): string => {
  if (val === null || val === undefined) return '—'
  return Math.round(val).toLocaleString()
}

const balanceClass = (val: number): string =>
  val < 0
    ? 'text-emerald-600 dark:text-emerald-400'
    : 'text-rose-600 dark:text-rose-400'
</script>

<template>
  <BaseCard v-if="track" class="space-y-4 h-full">
    <h3 class="font-bold text-base text-center">熱量平衡（含補值）</h3>

    <div class="text-center text-sm">
      <p class="text-gray-500 dark:text-zinc-400">累積攝取</p>
      <p class="text-xl font-black tabular-nums text-indigo-600 dark:text-indigo-400">
        {{ fmt(track.total_consumed_kcal) }}
      </p>
      <p class="text-xs text-gray-400">kcal · 納入 {{ track.days_included }} 曆日</p>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full text-sm text-center border-collapse">
        <thead>
          <tr class="text-xs text-gray-500 dark:text-zinc-400">
            <th class="pb-2 font-medium text-left w-[28%]" />
            <th class="pb-2 font-semibold text-emerald-600 dark:text-emerald-400">計畫</th>
            <th class="pb-2 font-semibold text-amber-600 dark:text-amber-400">維持 (TDEE)</th>
          </tr>
        </thead>
        <tbody class="tabular-nums">
          <tr>
            <td class="py-2 text-left text-gray-500 dark:text-zinc-400">累積對照</td>
            <td class="py-2 font-bold">{{ fmt(track.total_target_kcal) }}</td>
            <td class="py-2 font-bold">{{ fmt(track.total_maintenance_kcal) }}</td>
          </tr>
          <tr class="border-t border-gray-100 dark:border-zinc-800">
            <td class="py-2 text-left text-gray-500 dark:text-zinc-400">累積差額</td>
            <td class="py-2 font-bold" :class="balanceClass(track.total_balance_kcal)">
              {{ fmt(track.total_balance_kcal) }}
            </td>
            <td class="py-2 font-bold" :class="balanceClass(track.total_balance_vs_maintenance_kcal)">
              {{ fmt(track.total_balance_vs_maintenance_kcal) }}
            </td>
          </tr>
          <tr class="border-t border-gray-100 dark:border-zinc-800">
            <td class="py-2 text-left text-gray-500 dark:text-zinc-400">日均差額</td>
            <td class="py-2 font-bold text-gray-800 dark:text-zinc-100">
              {{ fmt(track.avg_balance_per_day) }}
            </td>
            <td class="py-2 font-bold text-gray-800 dark:text-zinc-100">
              {{ fmt(track.avg_balance_vs_maintenance_per_day) }}
            </td>
          </tr>
          <tr
            v-if="locfBmrKcal != null"
            class="border-t border-gray-100 dark:border-zinc-800 text-xs text-gray-500 dark:text-zinc-400"
          >
            <td class="py-2 text-left">BMR 參考</td>
            <td colspan="2" class="py-2">約 {{ fmt(locfBmrKcal) }} kcal/日（區間末快照）</td>
          </tr>
        </tbody>
      </table>
    </div>

    <p class="text-xs text-center text-gray-400 dark:text-zinc-500">
      正為盈餘、負為赤字 · 計畫＝減脂／增重目標；維持＝不變重熱量 · 體重推估看「維持」欄
    </p>
  </BaseCard>
</template>
