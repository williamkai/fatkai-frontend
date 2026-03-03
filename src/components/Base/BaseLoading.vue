<script setup lang="ts">
import { computed } from 'vue'

type ThemeColor = 'indigo' | 'orange' | 'blue' | 'green'

const props = withDefaults(
  defineProps<{
    active: boolean // 控制顯示/隱藏
    text?: string // 載入文字
    theme?: ThemeColor
  }>(),
  {
    text: '載入中...',
    theme: 'indigo',
  },
)

// 計算顏色樣式
const themeClasses = computed(() => {
  const map: Record<ThemeColor, { spinner: string; text: string }> = {
    indigo: {
      spinner: 'border-indigo-600',
      text: 'text-indigo-600 dark:text-indigo-400',
    },
    orange: {
      spinner: 'border-orange-500',
      text: 'text-orange-600 dark:text-orange-400',
    },
    blue: {
      spinner: 'border-blue-600',
      text: 'text-blue-600 dark:text-blue-400',
    },
    green: {
      spinner: 'border-green-600',
      text: 'text-green-600 dark:text-green-400',
    },
  }

  // 加上防呆機制，如果傳入不認識的顏色，就給預設的 indigo
  return map[props.theme] || map['indigo']
})
</script>

<template>
  <transition
    enter-active-class="transition-opacity duration-200"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition-opacity duration-200"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="active"
      class="absolute inset-0 z-10 bg-white/60 dark:bg-zinc-900/60 backdrop-blur-[1px] rounded-xl flex items-start justify-center pt-20"
    >
      <div class="flex flex-col items-center gap-3">
        <div
          class="animate-spin inline-block w-8 h-8 border-4 border-t-transparent rounded-full"
          :class="themeClasses.spinner"
        ></div>

        <p class="text-xs font-bold animate-pulse" :class="themeClasses.text">
          {{ text }}
        </p>
      </div>
    </div>
  </transition>
</template>
