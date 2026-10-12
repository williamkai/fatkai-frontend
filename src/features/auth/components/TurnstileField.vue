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
const isLoading = ref(false)
const loadError = ref<string | null>(null)
let widgetId: string | undefined
const guard = useAsyncGuard()

const resolvedSiteKey = computed(
  () => props.siteKey || import.meta.env.VITE_TURNSTILE_SITE_KEY || '',
)

function mountWidget(): void {
  const el = rootRef.value
  const key = resolvedSiteKey.value
  if (!el || !key) throw new Error('Turnstile 掛載目標或 site key 不存在')
  if (!window.turnstile) throw new Error('Turnstile 腳本載入後未提供 API')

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
  rootRef.value?.replaceChildren()
}

async function initializeWidget(): Promise<void> {
  if (!resolvedSiteKey.value) {
    console.warn('[Turnstile] 未設定 VITE_TURNSTILE_SITE_KEY')
    teardownWidget()
    emit('update:modelValue', '')
    return
  }

  isLoading.value = true
  loadError.value = null
  emit('update:modelValue', '')
  teardownWidget()

  // 整段（腳本載入＋nextTick＋掛載）都包進 run()，讓「是否為最新一次呼叫」統一由
  // useAsyncGuard 判斷；current 記錄結果供 finally 決定要不要重置 isLoading（同款寫法
  // 見 useAnalyticsDiet.ts 的同款註解）。
  let current = true
  try {
    const result = await guard.run(async () => {
      await loadTurnstileScript()
      await nextTick()
      mountWidget()
    })
    current = result.ok
  } catch (error) {
    console.warn('[Turnstile]', error)
    loadError.value = '人機驗證載入失敗，請檢查網路後重試。'
  } finally {
    if (current) {
      isLoading.value = false
    }
  }
}

function retryWidget(): void {
  void initializeWidget()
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
  () => [props.theme, props.size, resolvedSiteKey.value],
  () => {
    void initializeWidget()
  },
)

onMounted(() => {
  void initializeWidget()
})

onUnmounted(() => {
  teardownWidget()
})
</script>

<template>
  <div class="turnstile-container">
    <div v-if="!resolvedSiteKey" class="error-text" role="alert">
      人機驗證暫時無法使用，請稍後再試。
    </div>
    <div v-else-if="loadError" class="error-text" role="alert">
      <p>{{ loadError }}</p>
      <button type="button" class="retry-button" :disabled="isLoading" @click="retryWidget">
        {{ isLoading ? '重新載入中…' : '重新載入人機驗證' }}
      </button>
    </div>
    <div v-else class="turnstile-wrapper">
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

.retry-button {
  @apply mt-3 min-h-11 rounded-lg border border-amber-600 px-4 py-2 font-bold transition-colors hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-400 dark:hover:bg-amber-950/30;
}
</style>
