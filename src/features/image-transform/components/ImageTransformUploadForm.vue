<script setup lang="ts">
import { IMAGE_TRANSFORM_PARAM_LABEL, MAX_PENDING_IMAGE_TRANSFORMS } from '../constants'
import type {
  ImageTransformLimits,
  ImageTransformParamsForm,
  ImageTransformStyleOption,
} from '../types'

/**
 * 上傳表單（單欄步驟式）：① 選圖（點擊或拖曳，選後預覽）② 選風格（可展開進階設定）③ 送出。
 * 檔案驗證、選項載入、上傳與回饋由 useImageTransformCreate 處理，這裡只 emit。
 */
const props = defineProps<{
  previewUrl: string | null
  fileName: string | null
  styles: ImageTransformStyleOption[]
  limits: ImageTransformLimits | null
  styleId: number | null
  params: ImageTransformParamsForm
  isOptionsLoading: boolean
  isOptionsError: boolean
  isSubmitting: boolean
  /** 同時處理中已達上限時停用送出 */
  isPendingLimitReached: boolean
  /** 帶入上次設定時預設展開進階設定，讓使用者看得到套用的參數 */
  initialAdvancedOpen?: boolean
}>()

const emit = defineEmits<{
  (e: 'select', file: File): void
  (e: 'clear'): void
  (e: 'select-style', id: number): void
  (e: 'update:params', val: ImageTransformParamsForm): void
  (e: 'reset-params'): void
  (e: 'retry-options'): void
  (e: 'submit'): void
}>()

const openedPanels = ref<string[]>(props.initialAdvancedOpen ? ['advanced'] : [])
const fileInputRef = ref<HTMLInputElement | null>(null)
const isDragOver = ref(false)

const canSubmit = computed(
  () =>
    !!props.previewUrl &&
    props.styleId !== null &&
    !props.isSubmitting &&
    !props.isPendingLimitReached,
)

/** 選項已載入但沒有任何啟用中的風格 */
const hasNoStyles = computed(
  () => !props.isOptionsLoading && !props.isOptionsError && !!props.limits && !props.styles.length,
)

type SliderParamKey = 'strength' | 'steps' | 'guidance_scale'

const SLIDER_FIELDS: readonly { key: SliderParamKey; hint: string }[] = [
  { key: 'strength', hint: '越高風格越明顯，但越不像原圖' },
  { key: 'steps', hint: '越高細節越多，處理時間也越長' },
  { key: 'guidance_scale', hint: '越高越貼近風格設定，過高可能失真' },
]

function updateParams(patch: Partial<ImageTransformParamsForm>): void {
  emit('update:params', { ...props.params, ...patch })
}

function onSliderChange(key: SliderParamKey, value: number | number[]): void {
  const next = Array.isArray(value) ? value[0] : value
  if (next !== undefined) updateParams({ [key]: next })
}

function onSeedChange(value: number | null | undefined): void {
  updateParams({ seed: typeof value === 'number' ? value : null })
}

function openPicker(): void {
  if (props.isSubmitting) return
  fileInputRef.value?.click()
}

function onFileChange(event: Event): void {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) emit('select', file)
  target.value = ''
}

function onDrop(event: DragEvent): void {
  isDragOver.value = false
  if (props.isSubmitting) return
  const file = event.dataTransfer?.files?.[0]
  if (file) emit('select', file)
}
</script>

<template>
  <BaseCard :hoverable="false" class="space-y-6">
    <!-- sr-only 而非 hidden：iOS PWA standalone 下 display:none 的 file input 常不觸發 change -->
    <input
      ref="fileInputRef"
      type="file"
      accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
      class="sr-only"
      @change="onFileChange"
    />

    <section class="space-y-3">
      <h3 class="flex items-center gap-2 font-bold text-gray-800 dark:text-gray-100">
        <span
          class="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300"
        >
          1
        </span>
        選擇圖片
      </h3>

      <div v-if="previewUrl" class="space-y-3">
        <div
          class="flex h-64 items-center justify-center overflow-hidden rounded-xl bg-gray-50 dark:bg-zinc-900"
        >
          <img :src="previewUrl" alt="預覽" class="h-full w-full object-contain" />
        </div>
        <div class="flex items-center justify-between gap-3">
          <p class="min-w-0 truncate text-sm text-gray-500" :title="fileName ?? undefined">
            {{ fileName }}
          </p>
          <div class="flex shrink-0 gap-2">
            <el-button size="small" :disabled="isSubmitting" @click="openPicker">更換</el-button>
            <el-button size="small" :disabled="isSubmitting" @click="emit('clear')">
              移除
            </el-button>
          </div>
        </div>
      </div>

      <button
        v-else
        type="button"
        class="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-sm transition-colors disabled:cursor-not-allowed"
        :class="
          isDragOver
            ? 'border-indigo-400 bg-indigo-50 text-indigo-500 dark:bg-indigo-950/30'
            : 'border-gray-200 text-gray-400 hover:border-indigo-400 hover:text-indigo-500 dark:border-zinc-700'
        "
        :disabled="isSubmitting"
        aria-label="選擇圖片"
        @click="openPicker"
        @dragover.prevent="isDragOver = true"
        @dragleave.prevent="isDragOver = false"
        @drop.prevent="onDrop"
      >
        <el-icon :size="28"><i-ep-upload /></el-icon>
        <span>點擊或拖曳圖片到這裡</span>
        <span class="text-xs">JPG／PNG／GIF／WebP／AVIF，最大 50 MB</span>
      </button>
    </section>

    <section class="space-y-3">
      <h3 class="flex items-center gap-2 font-bold text-gray-800 dark:text-gray-100">
        <span
          class="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300"
        >
          2
        </span>
        選擇風格
      </h3>
      <p v-if="isOptionsLoading && !styles.length" class="text-sm text-gray-400">載入風格中…</p>
      <div v-else-if="isOptionsError && !styles.length" class="space-y-2">
        <el-alert type="error" :closable="false" show-icon title="無法載入轉換風格" />
        <el-button size="small" @click="emit('retry-options')">重新載入</el-button>
      </div>
      <el-alert
        v-else-if="hasNoStyles"
        type="info"
        :closable="false"
        show-icon
        title="目前沒有可用的風格，請稍後再試"
      />
      <div v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <button
          v-for="opt in styles"
          :key="opt.id"
          type="button"
          class="rounded-xl border-2 p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60"
          :class="
            styleId === opt.id
              ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/30'
              : 'border-gray-200 hover:border-indigo-300 dark:border-zinc-700'
          "
          :aria-pressed="styleId === opt.id"
          :disabled="isSubmitting"
          @click="emit('select-style', opt.id)"
        >
          <span class="flex items-center justify-between gap-2">
            <span class="font-bold text-gray-800 dark:text-gray-100">{{ opt.name }}</span>
            <el-icon v-if="styleId === opt.id" class="text-indigo-500"><i-ep-check /></el-icon>
          </span>
          <span class="mt-1 block text-xs text-gray-500">{{ opt.description }}</span>
        </button>
      </div>

      <el-collapse v-if="limits && styleId !== null" v-model="openedPanels">
        <el-collapse-item title="進階設定" name="advanced">
          <div class="space-y-4">
            <div v-for="field in SLIDER_FIELDS" :key="field.key" class="space-y-1">
              <div class="flex items-center justify-between text-sm">
                <span class="font-medium text-gray-700 dark:text-gray-200">
                  {{ IMAGE_TRANSFORM_PARAM_LABEL[field.key] }}
                </span>
                <span class="font-mono text-gray-500">{{ params[field.key] }}</span>
              </div>
              <el-slider
                :model-value="params[field.key]"
                :min="limits[field.key].min"
                :max="limits[field.key].max"
                :step="limits[field.key].step"
                :disabled="isSubmitting"
                :aria-label="IMAGE_TRANSFORM_PARAM_LABEL[field.key]"
                @update:model-value="onSliderChange(field.key, $event)"
              />
              <p class="text-xs text-gray-400">{{ field.hint }}</p>
            </div>

            <div class="space-y-1">
              <span class="text-sm font-medium text-gray-700 dark:text-gray-200">
                {{ IMAGE_TRANSFORM_PARAM_LABEL.seed }}
              </span>
              <el-input-number
                :model-value="params.seed ?? undefined"
                :min="limits.seed.min"
                :max="limits.seed.max"
                :step="limits.seed.step"
                :precision="0"
                :controls="false"
                :disabled="isSubmitting"
                placeholder="留空為隨機"
                :aria-label="IMAGE_TRANSFORM_PARAM_LABEL.seed"
                class="w-full!"
                @update:model-value="onSeedChange"
              />
              <p class="text-xs text-gray-400">相同圖片、設定與種子會得到相同結果</p>
            </div>

            <el-button size="small" :disabled="isSubmitting" @click="emit('reset-params')">
              恢復風格預設
            </el-button>
          </div>
        </el-collapse-item>
      </el-collapse>
    </section>

    <div class="space-y-3">
      <el-alert
        v-if="isPendingLimitReached"
        type="warning"
        :closable="false"
        show-icon
        :title="`同時處理中的圖片最多 ${MAX_PENDING_IMAGE_TRANSFORMS} 張，請等待完成後再上傳`"
      />
      <el-button
        type="primary"
        size="large"
        class="w-full"
        :loading="isSubmitting"
        :disabled="!canSubmit"
        @click="emit('submit')"
      >
        開始轉換
      </el-button>
    </div>
  </BaseCard>
</template>
