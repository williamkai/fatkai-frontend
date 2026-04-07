<script setup lang="ts">
type ThemeStyle = {
  iconBg: string
  btn: string
  gradient: string
  subtitle: string
}

const THEME_MAP = {
  indigo: {
    iconBg: 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400',
    btn: 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20',
    gradient: 'from-indigo-600 to-blue-500 dark:from-indigo-400 dark:to-blue-400',
    subtitle: 'text-indigo-500/80 dark:text-indigo-400',
  },
  orange: {
    iconBg: 'bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400',
    btn: 'bg-orange-600 hover:bg-orange-700 shadow-orange-500/20',
    gradient: 'from-orange-600 to-red-500 dark:from-orange-400 dark:to-red-400',
    subtitle: 'text-orange-600/80 dark:text-orange-400',
  },
  green: {
    iconBg: 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400',
    btn: 'bg-green-600 hover:bg-green-700 shadow-green-500/20',
    gradient: 'from-green-600 to-teal-500 dark:from-green-400 dark:to-teal-400',
    subtitle: 'text-green-600/80 dark:text-green-400',
  },
  blue: {
    iconBg: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
    btn: 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20',
    gradient: 'from-blue-600 to-cyan-500 dark:from-blue-400 dark:to-cyan-400',
    subtitle: 'text-blue-600/80 dark:text-blue-400',
  },
  purple: {
    iconBg: 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400',
    btn: 'bg-purple-600 hover:bg-purple-700 shadow-purple-500/20',
    gradient: 'from-purple-600 to-pink-500 dark:from-purple-400 dark:to-pink-400',
    subtitle: 'text-purple-600/80 dark:text-purple-400',
  },
} as const satisfies Record<string, ThemeStyle>

type Theme = keyof typeof THEME_MAP

const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    icon?: string
    btnLabel?: string
    theme?: Theme
    layout?: 'row' | 'center' | 'left'
  }>(),
  {
    theme: 'indigo',
    layout: 'row',
  },
)

const emit = defineEmits<{
  (e: 'action'): void
}>()

// ✅ 無 fallback，型別已保證安全
const themeClasses = computed(() => THEME_MAP[props.theme])
</script>

<template>
  <div
    class="flex gap-4 mb-6 transition-all duration-300"
    :class="[
      layout === 'center'
        ? 'flex-col items-center text-center justify-center py-4'
        : 'flex-col sm:flex-row sm:items-center justify-between',
    ]"
  >
    <div class="flex items-center gap-3" :class="{ 'flex-col gap-2': layout === 'center' }">
      <div
        v-if="icon"
        class="transition-transform duration-300 cursor-default"
        :class="[
          layout === 'center'
            ? 'text-4xl md:text-5xl filter drop-shadow-sm hover:scale-110 mb-2 bg-transparent'
            : `p-3 rounded-2xl ${themeClasses.iconBg} text-2xl`,
        ]"
      >
        <span>{{ icon }}</span>
      </div>

      <div>
        <h1
          class="font-black tracking-tight text-gray-900 dark:text-white"
          :class="[
            layout === 'center'
              ? `text-3xl md:text-4xl bg-clip-text text-transparent bg-linear-to-br ${themeClasses.gradient}`
              : 'text-2xl',
          ]"
        >
          {{ title }}
        </h1>

        <p
          v-if="subtitle"
          class="font-medium mt-1"
          :class="[
            layout === 'center'
              ? `text-[10px] md:text-xs uppercase tracking-[0.2em] font-bold ${themeClasses.subtitle}`
              : 'text-gray-500 dark:text-gray-400 text-sm',
          ]"
        >
          {{ subtitle }}
        </p>
      </div>
    </div>

    <div v-if="btnLabel || $slots.default" :class="{ 'mt-4': layout === 'center' }">
      <slot>
        <button
          v-if="btnLabel"
          @click="emit('action')"
          :class="[
            'group relative inline-flex items-center justify-center gap-2 px-6 py-2.5 text-white rounded-xl transition-all duration-200 shadow-md w-full sm:w-auto overflow-hidden active:scale-95',
            themeClasses.btn,
          ]"
        >
          <el-icon><i-ep-plus /></el-icon>
          <span class="relative font-bold text-sm tracking-wide">{{ btnLabel }}</span>
        </button>
      </slot>
    </div>
  </div>
</template>
