<script setup lang="ts">
export interface AnalyticsSegmentedControlOption {
  label: string
  value: string
  disabled?: boolean
}

interface Props {
  options: readonly AnalyticsSegmentedControlOption[]
  modelValue: string
  /** 'sm'（預設）：px-3 py-1.5 rounded-lg；'md'：px-4 py-2 rounded-xl（AnalyticsModuleTabs 用） */
  size?: 'sm' | 'md'
  /** 按鈕文字大小 class，預設 'text-sm' */
  textSizeClass?: string
  /** 未選取按鈕是否有 hover 效果，預設 true */
  hoverInactive?: boolean
  /** 外層容器 class，預設 'flex flex-wrap justify-center gap-2' */
  containerClass?: string
}

const props = withDefaults(defineProps<Props>(), {
  size: 'sm',
  textSizeClass: 'text-sm',
  hoverInactive: true,
  containerClass: 'flex flex-wrap justify-center gap-2',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const handleClick = (option: AnalyticsSegmentedControlOption): void => {
  if (option.disabled) return
  emit('update:modelValue', option.value)
}

const buttonClass = (option: AnalyticsSegmentedControlOption): string => {
  const sizeClass = props.size === 'md' ? 'px-4 py-2 rounded-xl' : 'px-3 py-1.5 rounded-lg'
  const base = `${sizeClass} ${props.textSizeClass} font-bold border transition-all`

  if (props.modelValue === option.value) {
    return `${base} bg-indigo-600 text-white border-indigo-600`
  }
  if (option.disabled) {
    return `${base} bg-gray-100 dark:bg-zinc-800 text-gray-400 border-gray-200 dark:border-zinc-700 cursor-not-allowed`
  }
  const hover = props.hoverInactive ? ' hover:bg-indigo-50 dark:hover:bg-zinc-800' : ''
  return `${base} bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700${hover}`
}
</script>

<template>
  <div :class="containerClass">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :disabled="option.disabled"
      :aria-pressed="modelValue === option.value"
      :class="buttonClass(option)"
      @click="handleClick(option)"
    >
      {{ option.label }}
    </button>
  </div>
</template>
