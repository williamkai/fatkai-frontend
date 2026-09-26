<script setup lang="ts">
import {
  GENERATION_PARAMS_LIMITS,
  IMAGE_TRANSFORM_SCHEDULER_OPTIONS,
  STRENGTH_PRESETS,
} from '../constants/imageTransform'
import type { GenerationParams, ImageTransformModelFile, LoraSpec } from '../types'
import { appendPromptTag, recommendedAdvancedParams } from '../utils/imageTransformParams'

/**
 * 完整 GenerationParams 編輯（風格表單與試跑共用）。以 v-model 整包更新，不直接改 props。
 * 常用欄位直接顯示並附白話說明；不常改的欄位收在「進階設定」。
 * 主模型／LoRA 只能從 SD 1.5 模型清單選；清單外的舊值仍會顯示檔名，送出後由後端檢查。
 */
const props = withDefaults(
  defineProps<{
    modelValue: GenerationParams
    checkpoints: ImageTransformModelFile[]
    loras: ImageTransformModelFile[]
    disabled?: boolean
  }>(),
  { disabled: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: GenerationParams): void
}>()

const LIMITS = GENERATION_PARAMS_LIMITS
const expandedSections = ref<string[]>([])

const canAddLora = computed(
  () => !props.disabled && props.modelValue.loras.length < LIMITS.maxLoras,
)
/** 已選 LoRA 但 prompt 沒有任何建議標籤時提醒；LoRA 通常要靠觸發詞才明顯生效 */
const missingTriggerLoras = computed(() =>
  props.modelValue.loras.filter((lora) => {
    const tags = suggestedTags(lora.file)
    return tags.length > 0 && !tags.some((tag) => promptHasTag(tag))
  }),
)

function update(patch: Partial<GenerationParams>): void {
  emit('update:modelValue', { ...props.modelValue, ...patch })
}

function updateLora(index: number, patch: Partial<LoraSpec>): void {
  const loras = props.modelValue.loras.map((lora, i) =>
    i === index ? { ...lora, ...patch } : lora,
  )
  update({ loras })
}

function addLora(): void {
  if (!canAddLora.value) return
  update({ loras: [...props.modelValue.loras, { file: '', scale: 0.8 }] })
}

function removeLora(index: number): void {
  update({ loras: props.modelValue.loras.filter((_, i) => i !== index) })
}

function suggestedTags(file: string): string[] {
  return props.loras.find((model) => model.filename === file)?.suggested_tags ?? []
}

function promptHasTag(tag: string): boolean {
  return props.modelValue.prompt
    .split(',')
    .map((part) => part.trim())
    .includes(tag)
}

function appendTag(tag: string): void {
  if (props.disabled) return
  update({ prompt: appendPromptTag(props.modelValue.prompt, tag) })
}

function resetAdvanced(): void {
  if (props.disabled) return
  update(recommendedAdvancedParams())
}

/** el-input-number 清空時給 undefined／null；必填數字欄位沿用原值 */
function toNumber(value: number | null | undefined, fallback: number): number {
  return typeof value === 'number' ? value : fallback
}

function toNullableNumber(value: number | null | undefined): number | null {
  return typeof value === 'number' ? value : null
}

function formatSize(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(0)} MB`
}
</script>

<template>
  <div class="space-y-4">
    <div
      class="rounded-lg bg-indigo-50 p-3 text-xs leading-relaxed text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200"
    >
      <p class="font-semibold">一個風格 = 1 個主模型 + 0～5 個 LoRA + 提示詞 + 轉換強度</p>
      <p>
        主模型像「畫家」，決定基本畫風；LoRA 像「給畫家的風格指導」，不能單獨使用，要疊在主模型上。
        不確定怎麼填時，只要選主模型、寫 Prompt，其他欄位都已經填好建議值。
      </p>
    </div>

    <el-form-item label="主模型（畫家）">
      <el-select
        :model-value="modelValue.base_model"
        filterable
        placeholder="選擇主模型"
        no-data-text="模型清單為空（worker 未上線或沒有 SD 1.5 主模型）"
        :disabled="disabled"
        class="w-full"
        @update:model-value="update({ base_model: $event })"
      >
        <el-option
          v-for="model in checkpoints"
          :key="model.filename"
          :label="model.filename"
          :value="model.filename"
        >
          <span>{{ model.filename }}</span>
          <span class="float-right text-xs text-gray-400">{{ formatSize(model.size_bytes) }}</span>
        </el-option>
      </el-select>
      <p class="mt-1 text-xs text-gray-500">
        models 資料夾中 2～4 GB 的大檔案。放進資料夾約 1 分鐘後會出現在這裡。
      </p>
    </el-form-item>

    <el-form-item :label="`LoRA（風格指導，選填，最多 ${LIMITS.maxLoras} 個）`">
      <div class="w-full space-y-3">
        <div
          v-for="(lora, index) in modelValue.loras"
          :key="index"
          class="space-y-2 rounded-lg border border-gray-100 p-2 dark:border-zinc-800"
        >
          <div class="flex items-center gap-2">
            <el-select
              :model-value="lora.file"
              filterable
              placeholder="選擇 LoRA"
              no-data-text="沒有可用的 SD 1.5 LoRA"
              :disabled="disabled"
              class="min-w-0 flex-1"
              :aria-label="`LoRA ${index + 1} 檔案`"
              @update:model-value="updateLora(index, { file: $event })"
            >
              <el-option
                v-for="model in loras"
                :key="model.filename"
                :label="model.filename"
                :value="model.filename"
              />
            </el-select>
            <el-input-number
              :model-value="lora.scale"
              :min="LIMITS.loraScale.min"
              :max="LIMITS.loraScale.max"
              :step="LIMITS.loraScale.step"
              :precision="2"
              :disabled="disabled"
              controls-position="right"
              class="w-28!"
              :aria-label="`LoRA ${index + 1} 權重`"
              @update:model-value="updateLora(index, { scale: toNumber($event, lora.scale) })"
            />
            <el-button
              text
              type="danger"
              :disabled="disabled"
              :aria-label="`移除 LoRA ${index + 1}`"
              @click="removeLora(index)"
            >
              <el-icon><i-ep-delete /></el-icon>
            </el-button>
          </div>
          <div v-if="suggestedTags(lora.file).length" class="flex flex-wrap items-center gap-1">
            <span class="text-xs text-gray-400">觸發詞（點一下加入 Prompt）：</span>
            <button
              v-for="tag in suggestedTags(lora.file)"
              :key="tag"
              type="button"
              class="rounded-full bg-indigo-50 px-2 py-0.5 text-xs text-indigo-600 hover:bg-indigo-100 disabled:cursor-not-allowed dark:bg-indigo-950/40 dark:text-indigo-300"
              :disabled="disabled || promptHasTag(tag)"
              :title="promptHasTag(tag) ? '已在 Prompt 中' : `加入 Prompt：${tag}`"
              @click="appendTag(tag)"
            >
              {{ promptHasTag(tag) ? '✓' : '+' }} {{ tag }}
            </button>
          </div>
        </div>
        <el-button size="small" :disabled="!canAddLora" @click="addLora">
          <el-icon class="mr-1"><i-ep-plus /></el-icon>
          新增 LoRA
        </el-button>
        <p class="text-xs text-gray-500">
          右邊數字是權重：0.8 是常用起點，太高畫面容易變形，太低幾乎沒效果。
        </p>
        <el-alert
          v-if="missingTriggerLoras.length"
          type="info"
          :closable="false"
          show-icon
          title="Prompt 還沒有加入 LoRA 的觸發詞"
          description="多數 LoRA 要在 Prompt 裡寫出觸發詞才會明顯生效，建議點上方的標籤加入前一兩個。"
        />
      </div>
    </el-form-item>

    <el-form-item label="Prompt（想畫成什麼樣子）">
      <el-input
        :model-value="modelValue.prompt"
        type="textarea"
        :rows="3"
        :maxlength="LIMITS.promptMaxLength"
        show-word-limit
        :disabled="disabled"
        placeholder="例如：anime style food, cel shading, clean lineart, vibrant colors, simple background"
        @update:model-value="update({ prompt: $event })"
      />
      <p class="mt-1 text-xs text-gray-500">
        用英文、逗號分隔的關鍵字描述畫風與主體。轉換食物時記得寫 food，否則模型可能往人物方向畫。
      </p>
    </el-form-item>

    <el-form-item label="Negative prompt（不想出現的東西）">
      <el-input
        :model-value="modelValue.negative_prompt"
        type="textarea"
        :rows="2"
        :maxlength="LIMITS.promptMaxLength"
        show-word-limit
        :disabled="disabled"
        @update:model-value="update({ negative_prompt: $event })"
      />
      <p class="mt-1 text-xs text-gray-500">
        已預填通用建議值（避免寫實照片感、模糊、文字浮水印、多出人物）。畫面出現多餘東西時，把它的英文加在這裡。
      </p>
    </el-form-item>

    <el-form-item label="轉換強度 strength">
      <div class="w-full space-y-2">
        <div class="flex flex-wrap gap-2">
          <el-button
            v-for="preset in STRENGTH_PRESETS"
            :key="preset.value"
            size="small"
            :type="modelValue.strength === preset.value ? 'primary' : 'default'"
            :disabled="disabled"
            :title="preset.hint"
            @click="update({ strength: preset.value })"
          >
            {{ preset.label }}（{{ preset.value }}）
          </el-button>
          <el-input-number
            :model-value="modelValue.strength"
            :min="LIMITS.strength.min"
            :max="LIMITS.strength.max"
            :step="LIMITS.strength.step"
            :precision="2"
            size="small"
            :disabled="disabled"
            aria-label="轉換強度"
            @update:model-value="update({ strength: toNumber($event, modelValue.strength) })"
          />
        </div>
        <p class="text-xs text-gray-500">
          越高越不像原圖。實測 0.35～0.45 最平衡；0.5 以上模型常會自己加料（例如多出青菜或人物）。
        </p>
      </div>
    </el-form-item>

    <el-collapse v-model="expandedSections">
      <el-collapse-item name="advanced" title="進階設定（已填好建議值，通常不用改）">
        <div class="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <el-form-item label="步數 steps">
            <el-input-number
              :model-value="modelValue.steps"
              :min="LIMITS.steps.min"
              :max="LIMITS.steps.max"
              :step="LIMITS.steps.step"
              :precision="0"
              :disabled="disabled"
              class="w-full!"
              @update:model-value="update({ steps: toNumber($event, modelValue.steps) })"
            />
            <p class="mt-1 text-xs text-gray-500">
              建議 20。越多越細緻也越慢，40 步幾乎沒差卻慢將近一倍。
            </p>
          </el-form-item>
          <el-form-item label="提示詞貼合度 guidance">
            <el-input-number
              :model-value="modelValue.guidance_scale"
              :min="LIMITS.guidanceScale.min"
              :max="LIMITS.guidanceScale.max"
              :step="LIMITS.guidanceScale.step"
              :precision="2"
              :disabled="disabled"
              class="w-full!"
              @update:model-value="
                update({ guidance_scale: toNumber($event, modelValue.guidance_scale) })
              "
            />
            <p class="mt-1 text-xs text-gray-500">
              建議 7～9。越高越照 Prompt 畫，太高顏色會過飽和。
            </p>
          </el-form-item>
          <el-form-item label="輸出尺寸 size（長邊像素）">
            <el-input-number
              :model-value="modelValue.size"
              :min="LIMITS.size.min"
              :max="LIMITS.size.max"
              :step="LIMITS.size.step"
              step-strictly
              :disabled="disabled"
              class="w-full!"
              @update:model-value="update({ size: toNumber($event, modelValue.size) })"
            />
            <p class="mt-1 text-xs text-gray-500">
              建議 512（模型的訓練尺寸）。加大會明顯變慢，伺服器上尤其吃力。
            </p>
          </el-form-item>
          <el-form-item label="隨機種子 seed">
            <el-input-number
              :model-value="modelValue.seed ?? undefined"
              :min="LIMITS.seed.min"
              :max="LIMITS.seed.max"
              :precision="0"
              :controls="false"
              :disabled="disabled"
              placeholder="留空為每次隨機"
              class="w-full!"
              @update:model-value="update({ seed: toNullableNumber($event) })"
            />
            <p class="mt-1 text-xs text-gray-500">
              建議留空。填固定數字時，同一張圖每次會得到一模一樣的結果。
            </p>
          </el-form-item>
          <el-form-item label="Clip skip">
            <el-input-number
              :model-value="modelValue.clip_skip ?? undefined"
              :min="LIMITS.clipSkip.min"
              :max="LIMITS.clipSkip.max"
              :precision="0"
              :disabled="disabled"
              placeholder="留空為 1"
              class="w-full!"
              @update:model-value="update({ clip_skip: toNullableNumber($event) })"
            />
            <p class="mt-1 text-xs text-gray-500">
              動漫類模型填 2，寫實類模型填 1。模型頁面通常會註明。
            </p>
          </el-form-item>
          <el-form-item label="取樣器 scheduler">
            <el-select
              :model-value="modelValue.scheduler"
              :disabled="disabled"
              class="w-full"
              @update:model-value="update({ scheduler: $event })"
            >
              <el-option
                v-for="opt in IMAGE_TRANSFORM_SCHEDULER_OPTIONS"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </el-select>
            <p class="mt-1 text-xs text-gray-500">建議 DPM++ 2M Karras；Euler a 的結果比較隨機。</p>
          </el-form-item>
        </div>
        <el-button size="small" :disabled="disabled" @click="resetAdvanced">恢復建議值</el-button>
      </el-collapse-item>
    </el-collapse>
  </div>
</template>
