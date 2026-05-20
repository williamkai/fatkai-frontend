<script setup lang="ts">
import {
  INSIGHTS_VERDICT_STATUS_LABEL,
  INSIGHTS_VERDICT_STATUS_THEME,
} from '../../constants/insights-verdict-status'
import { INSIGHTS_BODY_CLASS } from '../../constants/insights-typography'
import type { InsightsVerdictStatus } from '../../types'

const props = defineProps<{
  status: InsightsVerdictStatus
  message: string
}>()

const theme = computed(() => INSIGHTS_VERDICT_STATUS_THEME[props.status])
const statusLabel = computed(() => INSIGHTS_VERDICT_STATUS_LABEL[props.status])
</script>

<template>
  <div class="rounded-2xl border p-4 md:p-5 text-center" :class="[theme.border, theme.bg]">
    <p class="text-sm font-bold uppercase tracking-wide mb-1" :class="theme.text">
      區間總評 · {{ statusLabel }}
    </p>
    <p
      :class="[
        INSIGHTS_BODY_CLASS,
        'md:text-lg font-medium text-gray-800 dark:text-zinc-100 leading-relaxed max-w-2xl mx-auto',
      ]"
    >
      {{ message }}
    </p>
  </div>
</template>
