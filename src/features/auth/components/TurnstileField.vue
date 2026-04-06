<script setup lang="ts">
import { loadTurnstileScript } from '../composables/loadTurnstileScript'

const props = withDefaults(
  defineProps<{
    modelValue: string
    siteKey?: string
    /** 主題：'light' | 'dark' | 'auto' */
    theme?: 'light' | 'dark' | 'auto'
    /** 尺寸：'normal' | 'compact' | 'flexible' */
    size?: 'normal' | 'compact' | 'flexible'
  }>(),
  {
    siteKey: '',
    theme: 'auto',
    size: 'normal',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const rootRef = ref<HTMLElement | null>(null)
let widgetId: string | undefined

const resolvedSiteKey = computed(
  () => props.siteKey || import.meta.env.VITE_TURNSTILE_SITE_KEY || '',
)

async function mountWidget(): Promise<void> {
  const el = rootRef.value
  const key = resolvedSiteKey.value
  if (!el || !key || !window.turnstile) return

  widgetId = window.turnstile.render(el, {
    sitekey: key,
    theme: props.theme,
    size: props.size, // 新增此行
    callback: (token: string) => emit('update:modelValue', token),
    'expired-callback': () => emit('update:modelValue', ''),
    'error-callback': () => emit('update:modelValue', ''),
  })
}

function teardownWidget(): void {
  if (widgetId !== undefined && window.turnstile) {
    window.turnstile.remove(widgetId)
    widgetId = undefined
  }
}

function reset(): void {
  emit('update:modelValue', '')
  if (widgetId !== undefined && window.turnstile) {
    window.turnstile.reset(widgetId)
  }
}

defineExpose({ reset })

// 監聽 props 變化以重新渲染（例如切換深淺色主題時）
watch(
  () => [props.theme, props.size],
  () => {
    teardownWidget()
    mountWidget()
  },
)

onMounted(async () => {
  if (!resolvedSiteKey.value) return
  try {
    await loadTurnstileScript()
    await nextTick()
    await mountWidget()
  } catch (e) {
    console.error('[Turnstile]', e)
  }
})

onUnmounted(() => {
  teardownWidget()
})
</script>

<template>
  <div class="turnstile-container">
    <div v-if="!resolvedSiteKey" class="error-text">
      未設定 VITE_TURNSTILE_SITE_KEY，無法顯示人機驗證。
    </div>
    <div v-show="resolvedSiteKey" class="turnstile-wrapper">
      <div ref="rootRef" />
    </div>
  </div>
</template>

<style scoped>
@reference '../../../assets/main.css';

/* 移除原本的 my-4 (上下邊距)，因為隱藏模式不需要佔據視覺空間 */
.turnstile-container {
  @apply w-full flex flex-col items-center;
}

/* 移除原本的 min-h-[65px] (最小高度)，讓它高度變為 0 */
.turnstile-wrapper {
  @apply flex justify-center items-center overflow-hidden w-full;
}

.error-text {
  @apply text-sm text-amber-600 dark:text-amber-400 font-medium py-2 border border-dashed border-amber-500/50 rounded w-full text-center;
}
</style>
