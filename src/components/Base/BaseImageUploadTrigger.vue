<script setup lang="ts">
/**
 * 目錄型卡片／列表（食物庫、動作庫）的代表圖片上傳入口：隱藏 file input＋觸發按鈕，選完檔案 emit
 * `select`。只負責外觀與選檔，實際上傳、權限判斷與錯誤回饋由呼叫端的 composable 處理。
 *
 * - `card`：沒有自訂圖片時整塊遮罩可點；已有圖片時改成角落小按鈕，不擋住點擊放大既有圖片。
 * - `thumb`：列表小頭像用，只在沒有自訂圖片時顯示遮罩（已有圖片改由 `action` 入口更換）。
 * - `action`：列表 suffix 的獨立圖示按鈕，一律顯示，版位不會因為有沒有圖而跳動。
 */
const props = withDefaults(
  defineProps<{
    variant: 'card' | 'thumb' | 'action'
    /** 是否已有自訂圖片（用 image_url 判斷，不能用顯示中的圖示是不是圖片判斷，預設圖示本身也是圖片） */
    hasImage: boolean
    /** 有任何一筆正在上傳（全域鎖）；disable 按鈕，避免重複選檔被 composable 靜默擋下、毫無視覺回饋 */
    disabled?: boolean
    /** 正在上傳的就是這一筆；換成轉圈動畫並強制顯示，手機沒有 hover 狀態會完全看不出在跑 */
    loading?: boolean
    /** 遮罩是否為圓形（配合圓形頭像） */
    rounded?: boolean
  }>(),
  { disabled: false, loading: false, rounded: false },
)

const emit = defineEmits<{
  (e: 'select', file: File): void
}>()

const showOverlay = computed(() => props.variant !== 'action' && !props.hasImage)
const showCorner = computed(() => props.variant === 'card' && props.hasImage)
const isRendered = computed(
  () => props.variant === 'action' || showOverlay.value || showCorner.value,
)
const label = computed(() => (props.hasImage ? '更換代表圖片' : '上傳代表圖片'))
const overlayIconClass = computed(() => (props.variant === 'card' ? 'text-2xl' : 'text-xs'))

const fileInputRef = ref<HTMLInputElement | null>(null)
const triggerUpload = (): void => {
  fileInputRef.value?.click()
}
const onFileChange = (event: Event): void => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) emit('select', file)
  target.value = ''
}
</script>

<template>
  <template v-if="isRendered">
    <!-- sr-only, not `hidden`：display:none 的 file input 在 iOS 已安裝 PWA（standalone）模式下
         選完照片後常常不會觸發 change，sr-only 讓元素留在 render tree 裡才會穩定觸發 -->
    <input
      ref="fileInputRef"
      type="file"
      accept="image/*"
      class="sr-only"
      tabindex="-1"
      aria-hidden="true"
      @change="onFileChange"
      @click.stop
    />
    <button
      v-if="showOverlay"
      type="button"
      :aria-label="label"
      :title="label"
      :disabled="disabled"
      @click.stop="triggerUpload"
      class="absolute inset-0 flex items-center justify-center transition-all disabled:cursor-not-allowed"
      :class="[
        rounded ? 'rounded-full' : '',
        loading
          ? 'bg-black/40 text-white'
          : 'bg-black/20 text-white hover:bg-black/40 focus-visible:bg-black/40 focus-visible:outline-2 focus-visible:outline-indigo-600',
      ]"
    >
      <el-icon v-if="loading" :class="[overlayIconClass, 'is-loading']"><i-ep-loading /></el-icon>
      <el-icon v-else :class="overlayIconClass"><i-ep-upload /></el-icon>
    </button>
    <button
      v-else-if="showCorner"
      type="button"
      :aria-label="label"
      :title="label"
      :disabled="disabled"
      @click.stop="triggerUpload"
      class="absolute bottom-1 right-1 z-10 p-1.5 bg-white/90 dark:bg-zinc-800/90 text-gray-600 dark:text-gray-300 rounded-full shadow-sm hover:shadow-md hover:text-indigo-600 dark:hover:text-indigo-400 border border-gray-100 dark:border-zinc-700 transition-all active:scale-95 opacity-100 disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <el-icon v-if="loading" class="text-sm is-loading"><i-ep-loading /></el-icon>
      <el-icon v-else class="text-sm"><i-ep-upload /></el-icon>
    </button>
    <button
      v-else
      type="button"
      :aria-label="label"
      :title="label"
      :disabled="disabled"
      @click.stop="triggerUpload"
      class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <el-icon v-if="loading" :size="16" class="is-loading"><i-ep-loading /></el-icon>
      <el-icon v-else :size="16"><i-ep-upload /></el-icon>
    </button>
  </template>
</template>
