<script setup lang="ts">
import { isIconImageUrlString } from '@/core/utils/iconDisplay'

/**
 * 跨頁標題區：圖示／漸層標題、副標、右側 slot（常用於列表／設定頁頂部）。
 */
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

interface TitleSegment {
  text: string
  isEmoji: boolean
}

// emoji 必須整組保留：含變體選擇符、膚色、ZWJ 組合、國旗、按鍵與旗幟 tag。
const EMOJI_TITLE_PATTERN =
  /(\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}[\uFE0E\uFE0F\p{Emoji_Modifier}]*(?:\u200D\p{Extended_Pictographic}[\uFE0E\uFE0F\p{Emoji_Modifier}]*)*(?:[\u{E0020}-\u{E007E}]+\u{E007F})?)/u

const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    icon?: string
    btnLabel?: string
    theme?: Theme
    layout?: 'row' | 'center'
  }>(),
  {
    theme: 'indigo',
    layout: 'row',
  },
)

const emit = defineEmits<{
  (e: 'action'): void
}>()

// 判斷 icon 是否為圖片路徑（支援 http、https、base64 或本地路徑 /）
const isImageUrl = computed(() => isIconImageUrlString(props.icon))

// theme 型別已限定為 THEME_MAP 的 key，不需要 fallback
const themeClasses = computed(() => THEME_MAP[props.theme])

// split 的捕獲群組落在奇數索引；只替一般文字套漸層，emoji 使用原生顯示。
const titleSegments = computed<TitleSegment[]>(() =>
  props.title
    .split(EMOJI_TITLE_PATTERN)
    .map((text: string, index: number): TitleSegment => ({ text, isEmoji: index % 2 === 1 }))
    .filter((segment: TitleSegment): boolean => segment.text.length > 0),
)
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
        v-if="icon || $slots.icon"
        class="transition-transform duration-300 cursor-default flex items-center justify-center"
        :class="[
          layout === 'center'
            ? 'mb-2 bg-transparent overflow-visible hover:scale-110 drop-shadow-sm'
            : `p-2.5 rounded-2xl ${themeClasses.iconBg} overflow-hidden`,
          // 如果是圖片，在 row 佈局下限制容器大小
          !isImageUrl && layout !== 'center' ? 'w-12 h-12' : '',
        ]"
      >
        <slot name="icon">
          <img
            v-if="isImageUrl"
            :src="icon"
            :alt="`${title}圖示`"
            class="object-contain"
            :class="[layout === 'center' ? 'h-16 w-16 md:h-20 md:w-20' : 'h-8 w-8']"
          />
          <span v-else :class="layout === 'center' ? 'text-5xl md:text-6xl' : 'text-2xl'">
            {{ icon }}
          </span>
        </slot>
      </div>

      <div>
        <h1
          class="font-black tracking-tight text-gray-900 dark:text-white"
          :class="layout === 'center' ? 'text-2xl sm:text-3xl md:text-4xl' : 'text-2xl'"
        >
          <template v-if="layout === 'center'">
            <span
              v-for="(segment, index) in titleSegments"
              :key="index"
              :class="
                segment.isEmoji
                  ? ''
                  : `bg-clip-text text-transparent bg-linear-to-br ${themeClasses.gradient}`
              "
              >{{ segment.text }}</span
            >
          </template>
          <template v-else>{{ title }}</template>
        </h1>

        <p
          v-if="subtitle"
          class="font-medium mt-1"
          :class="[
            layout === 'center'
              ? `text-xs md:text-sm uppercase tracking-[0.2em] font-bold ${themeClasses.subtitle}`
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
          type="button"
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
