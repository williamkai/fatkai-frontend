<script setup lang="ts">
import { BODY_METRIC_INPUT } from '@/core/constants'
import { formatDateLocal } from '@/core/utils/date'

import { ActivityLevel } from '@/core/types'
import type { BodyMetricItem, CreateBodyMetricData, UpdateBodyMetricData } from '../types'

const props = defineProps<{
  modelValue: boolean
  editData?: BodyMetricItem | null
  defaultDate?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'submit', value: CreateBodyMetricData | UpdateBodyMetricData): void
}>()

const isSubmitting = ref(false)
const initForm = (data?: BodyMetricItem | null) => {
  if (data) {
    // 編輯模式
    form.record_date = data.record_date
    form.weight = data.weight
    form.height = data.height ?? undefined
    form.body_fat = data.body_fat ?? undefined
    form.activity_level = data.activity_level ?? undefined
  } else {
    // 新增模式 → 用父層日期（沒有才 fallback 今天）
    form.record_date = props.defaultDate || formatDateLocal()
    form.weight = 0
    form.height = undefined
    form.body_fat = undefined
    form.activity_level = undefined
  }
}
const form = reactive<CreateBodyMetricData>({
  record_date: '',
  weight: 0,
  height: undefined,
  body_fat: undefined,
  activity_level: undefined,
})

const activityLevelOptions: { label: string; value: ActivityLevel; desc: string }[] = [
  { label: '久坐族', value: ActivityLevel.SEDENTARY, desc: '幾乎不運動' },
  { label: '輕量活動', value: ActivityLevel.LIGHT, desc: '每週 1-3 天' },
  { label: '中度活動', value: ActivityLevel.MODERATE, desc: '每週 3-5 天' },
  { label: '高度活動', value: ActivityLevel.ACTIVE, desc: '每週 6-7 天' },
  { label: '非常活躍', value: ActivityLevel.VERY_ACTIVE, desc: '每天高強度' },
  { label: '超高活動量', value: ActivityLevel.EXTRA_ACTIVE, desc: '每天多次高強度訓練' },
]

watch(
  () => ({
    editData: props.editData,
    visible: props.modelValue,
  }),
  ({ editData, visible }) => {
    if (visible) {
      initForm(editData)
    } else {
      isSubmitting.value = false
    }
  },
  { immediate: true },
)

const handleConfirm = () => {
  if (isSubmitting.value) return
  if (!form.weight) {
    ElMessage.warning('請輸入體重')
    return
  }
  isSubmitting.value = true
  if (props.editData) {
    const { weight, height, body_fat, activity_level } = form
    emit('submit', { weight, height, body_fat, activity_level })
  } else {
    emit('submit', { ...form })
  }
  // emit 是同步的，父元件非同步處理；nextTick 後重置防止 API 失敗時按鈕卡住
  nextTick(() => {
    isSubmitting.value = false
  })
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="editData ? '編輯身體數據' : '新增身體數據'"
    :loading="isSubmitting"
    :confirm-text="editData ? '更新' : '新增'"
    width="480px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleConfirm"
  >
    <div class="space-y-5 py-1">
      <div class="form-field">
        <label class="field-label">紀錄日期</label>
        <el-date-picker
          v-if="!editData"
          v-model="form.record_date"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="選擇日期"
          class="w-full!"
        />
        <div v-else class="record-date-readonly">
          <span class="record-date-readonly__value">{{ form.record_date }}</span>
          <p class="record-date-readonly__hint">測量日建立後不可變更</p>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div class="form-field">
          <label class="field-label">體重 <span class="field-unit">kg</span></label>
          <el-input-number
            v-model="form.weight"
            :min="0"
            v-bind="BODY_METRIC_INPUT.measure"
            class="w-full!"
            controls-position="right"
          />
        </div>
        <div class="form-field">
          <label class="field-label">身高 <span class="field-unit">cm</span></label>
          <el-input-number
            v-model="form.height"
            :min="0"
            v-bind="BODY_METRIC_INPUT.measure"
            class="w-full!"
            controls-position="right"
          />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div class="form-field">
          <label class="field-label">體脂率 <span class="field-unit">%</span></label>
          <el-input-number
            v-model="form.body_fat"
            :min="0"
            :max="80"
            v-bind="BODY_METRIC_INPUT.measure"
            class="w-full!"
            controls-position="right"
          />
        </div>
        <div class="form-field">
          <label class="field-label">活動量</label>
          <el-select v-model="form.activity_level" placeholder="選擇活動量" class="w-full!">
            <el-option
              v-for="item in activityLevelOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            >
              <div class="flex flex-col py-0.5">
                <span class="font-bold text-sm">{{ item.label }}</span>
                <span class="text-xs opacity-60">{{ item.desc }}</span>
              </div>
            </el-option>
          </el-select>
        </div>
      </div>

      <p
        class="text-xs text-gray-400 dark:text-zinc-500 leading-relaxed bg-gray-50 dark:bg-zinc-800/60 rounded-xl p-3"
      >
        💡 BMR 與 TDEE 將根據體重、身高、體脂率與活動量自動計算
      </p>
    </div>

    <template #footer-center>
      {{ editData ? '編輯模式' : '新增模式' }}
    </template>
  </BaseFormDialog>
</template>

<style scoped>
/* 這裡只保留元件專屬的佈局樣式，不再處理全域的 Popper */
.form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 12px;
  font-weight: 700;
  color: #6b7280;
  letter-spacing: 0.03em;
}

:global(.dark) .field-label {
  color: #a1a1aa;
}

.field-unit {
  font-weight: 400;
  opacity: 0.6;
  margin-left: 2px;
}

.record-date-readonly {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #f9fafb;
}

:global(.dark) .record-date-readonly {
  background: rgb(39 39 42 / 0.6);
}

.record-date-readonly__value {
  font-size: 14px;
  font-weight: 600;
  font-family: ui-monospace, monospace;
  color: #374151;
}

:global(.dark) .record-date-readonly__value {
  color: #e4e4e7;
}

.record-date-readonly__hint {
  font-size: 11px;
  color: #9ca3af;
  margin: 0;
}

:global(.dark) .record-date-readonly__hint {
  color: #71717a;
}
</style>
