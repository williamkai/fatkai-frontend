<script setup lang="ts">
import { splitFoodNameDisplay } from '../utils/foodNameDisplay'

const props = withDefaults(
  defineProps<{
    name: string
    /** 根元素額外 class（字型、顏色等） */
    tagClass?: string
    lines?: 1 | 2
    /** 設定後以 max-width: N em 整段換行（覆蓋 suffix flex 單行模式） */
    maxEm?: number
  }>(),
  { lines: 2 },
)

const parts = computed(() => splitFoodNameDisplay(props.name))

const rootStyle = computed(() =>
  props.maxEm != null ? { maxWidth: `${props.maxEm}em` } : undefined,
)

// wrap-anywhere：沒有空白可斷的長英數字串（或長括號內容）也能在任意位置換行，不撐出容器；
// 根元素的 title 讓被截斷的名稱滑鼠停留時可看完整內容
const narrowClass = computed(() => (props.lines === 2 ? 'line-clamp-2 wrap-anywhere' : 'truncate'))
</script>

<template>
  <div v-if="maxEm != null" class="min-w-0" :style="rootStyle" :title="name">
    <span :class="[tagClass, narrowClass]">{{ name }}</span>
  </div>
  <div v-else class="flex min-w-0 items-start gap-0.5" :title="name">
    <template v-if="parts.suffix">
      <span v-if="parts.main" :class="[tagClass, 'min-w-0 truncate']">{{ parts.main }}</span>
      <span :class="['shrink-0', tagClass]">{{ parts.suffix }}</span>
    </template>
    <span v-else :class="[tagClass, 'min-w-0', narrowClass]">{{ name }}</span>
  </div>
</template>
