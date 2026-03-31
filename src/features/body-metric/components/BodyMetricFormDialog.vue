<script setup lang="ts">
import { ActivityLevel } from '@/core/types'
import type { BodyMetricItem, CreateBodyMetricData } from '../types'

const props = defineProps<{
  modelValue: boolean
  editData?: BodyMetricItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'submit', value: CreateBodyMetricData): void
}>()

const isSubmitting = ref(false)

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
]

watch(
  () => props.editData,
  (val) => {
    if (val) {
      form.record_date = val.record_date
      form.weight = val.weight
      form.height = val.height ?? undefined
      form.body_fat = val.body_fat ?? undefined
      form.activity_level = val.activity_level ?? undefined
    } else {
      form.record_date = ''
      form.weight = 0
      form.height = undefined
      form.body_fat = undefined
      form.activity_level = undefined
    }
  },
  { immediate: true },
)

const handleConfirm = () => {
  if (!form.weight) {
    ElMessage.warning('請輸入體重')
    return
  }
  emit('submit', { ...form })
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
      <!-- 日期 -->
      <div class="form-field">
        <label class="field-label">紀錄日期</label>
        <el-date-picker
          v-model="form.record_date"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="選擇日期"
          class="!w-full"
          popper-class="body-metric-date-picker"
        />
      </div>

      <!-- 體重 / 身高 -->
      <div class="grid grid-cols-2 gap-4">
        <div class="form-field">
          <label class="field-label">體重 <span class="field-unit">kg</span></label>
          <el-input-number
            v-model="form.weight"
            :min="0"
            :step="0.1"
            :precision="1"
            class="!w-full"
            controls-position="right"
          />
        </div>
        <div class="form-field">
          <label class="field-label">身高 <span class="field-unit">cm</span></label>
          <el-input-number
            v-model="form.height"
            :min="0"
            :step="0.5"
            :precision="1"
            class="!w-full"
            controls-position="right"
          />
        </div>
      </div>

      <!-- 體脂率 / 活動量 -->
      <div class="grid grid-cols-2 gap-4">
        <div class="form-field">
          <label class="field-label">體脂率 <span class="field-unit">%</span></label>
          <el-input-number
            v-model="form.body_fat"
            :min="0"
            :max="80"
            :step="0.1"
            :precision="1"
            class="!w-full"
            controls-position="right"
          />
        </div>
        <div class="form-field">
          <label class="field-label">活動量</label>
          <el-select
            v-model="form.activity_level"
            placeholder="選擇活動量"
            class="!w-full"
            popper-class="body-metric-select-dropdown"
          >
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

      <!-- 提示說明 -->
      <p
        class="text-xs text-gray-400 dark:text-zinc-500 leading-relaxed bg-gray-50 dark:bg-zinc-800/60 rounded-xl p-3"
      >
        💡 BMR 與 TDEE 將根據體重、身高、體脂率與活動量自動計算
      </p>
    </div>

    <template #footer-left>
      {{ editData ? '編輯模式' : '新增模式' }}
    </template>
  </BaseFormDialog>
</template>

<style>
/*
  只保留 popper teleport 到 body 外的元件（DatePicker / Select 下拉）
  這些無法被 BaseFormDialog 的 .base-form-dialog 選到，所以留在這裡
  輸入框、標題、背景等全部已由 BaseFormDialog 的 CSS 統一處理
*/

/* DatePicker 彈出視窗 */
.dark .body-metric-date-picker.el-popper {
  --el-bg-color-overlay: #18181b !important;
  --el-border-color-light: #3f3f46 !important;
  --el-text-color-regular: #d4d4d8 !important;
  --el-datepicker-active-color: #10b981 !important;
}
.dark .body-metric-date-picker .el-date-picker__header-label,
.dark .body-metric-date-picker .el-date-table th {
  color: #a1a1aa !important;
}
.dark .body-metric-date-picker .el-date-table td .el-date-table-cell__text {
  color: #d4d4d8;
}
.dark .body-metric-date-picker .el-date-table td.today .el-date-table-cell__text {
  color: #10b981;
}
.dark .body-metric-date-picker .el-date-table td.current:not(.disabled) .el-date-table-cell {
  background-color: #10b981 !important;
}

/* Select 下拉選單 */
.dark .body-metric-select-dropdown.el-popper {
  --el-bg-color-overlay: #18181b !important;
  --el-border-color-light: #3f3f46 !important;
}
.dark .body-metric-select-dropdown .el-select-dropdown__item {
  color: #d4d4d8 !important;
}
.dark .body-metric-select-dropdown .el-select-dropdown__item:hover,
.dark .body-metric-select-dropdown .el-select-dropdown__item.is-hovering {
  background-color: #3f3f46 !important;
}
.dark .body-metric-select-dropdown .el-select-dropdown__item.is-selected {
  color: #10b981 !important;
}
</style>

<style scoped>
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
</style>
