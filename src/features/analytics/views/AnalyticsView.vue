<script setup lang="ts">
import { SystemModuleCode } from '@/core/types'

const authStore = useAuthStore()
const router = useRouter()

const canViewDietCard = computed(() => authStore.hasModule(SystemModuleCode.DIET_LOG))
const canViewWorkoutCard = computed(() => authStore.hasModule(SystemModuleCode.WORKOUT_LOG))
const canViewBodyMetricCard = computed(() => authStore.hasModule(SystemModuleCode.BODY_METRIC))
</script>

<template>
  <div class="max-w-6xl mx-auto space-y-6 pb-24">
    <BasePageHeader
      title="統計分析"
      subtitle="健身與飲食總覽"
      icon="/public/images/analytics/data-governance.png"
      theme="indigo"
      layout="center"
    />

    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <BaseCard>
        <template #header>
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-semibold">飲食紀錄總覽</h3>
            <el-tag v-if="canViewDietCard" type="success">可用</el-tag>
            <el-tag v-else type="info">未開通</el-tag>
          </div>
        </template>

        <div v-if="canViewDietCard" class="space-y-2 text-sm text-zinc-600 dark:text-zinc-300">
          <p>可查看每日熱量、三大營養素與週趨勢。</p>
          <el-button type="primary" plain @click="router.push('/diet-log')">前往飲食紀錄</el-button>
        </div>
        <div v-else class="space-y-2 text-sm text-zinc-500 dark:text-zinc-400">
          <p>尚未開通飲食紀錄模組，暫時無法顯示統計資料。</p>
        </div>
      </BaseCard>

      <BaseCard>
        <template #header>
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-semibold">健身紀錄總覽</h3>
            <el-tag v-if="canViewWorkoutCard" type="success">可用</el-tag>
            <el-tag v-else type="info">未開通</el-tag>
          </div>
        </template>

        <div v-if="canViewWorkoutCard" class="space-y-2 text-sm text-zinc-600 dark:text-zinc-300">
          <p>可查看訓練頻率、總組數與近期訓練分布。</p>
          <el-button type="warning" plain @click="router.push('/workout-log')"
            >前往健身紀錄</el-button
          >
        </div>
        <div v-else class="space-y-2 text-sm text-zinc-500 dark:text-zinc-400">
          <p>尚未開通健身紀錄模組，暫時無法顯示統計資料。</p>
        </div>
      </BaseCard>

      <BaseCard>
        <template #header>
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-semibold">體態紀錄總覽</h3>
            <el-tag v-if="canViewBodyMetricCard" type="success">可用</el-tag>
            <el-tag v-else type="info">未開通</el-tag>
          </div>
        </template>

        <div
          v-if="canViewBodyMetricCard"
          class="space-y-2 text-sm text-zinc-600 dark:text-zinc-300"
        >
          <p>可查看體重、體脂率與關鍵身體數據趨勢。</p>
          <el-button type="success" plain @click="router.push('/body-metric')"
            >前往體態紀錄</el-button
          >
        </div>
        <div v-else class="space-y-2 text-sm text-zinc-500 dark:text-zinc-400">
          <p>尚未開通體態紀錄模組，暫時無法顯示統計資料。</p>
        </div>
      </BaseCard>
    </div>
  </div>
</template>
