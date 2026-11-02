<script setup lang="ts">
import { MEAL_TYPE_OPTIONS } from '../constants/mealSession'
import type { MealSessionFormValue, MealSessionRead } from '../types'
import {
  emptyMealSessionForm,
  isMealSessionCutoffEarlier,
  mealSessionToForm,
  validateMealSessionForm,
} from '../utils/mealSessionForm'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editSession?: MealSessionRead | null
    loading?: boolean
  }>(),
  { editSession: null, loading: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'submit', form: MealSessionFormValue): void
}>()

const form = reactive<MealSessionFormValue>(emptyMealSessionForm())
const validationError = ref<string | null>(null)
const locked = computed<boolean>(
  () => props.editSession?.status === 'published' || props.editSession?.status === 'closed',
)
const cutoffEarlier = computed<boolean>(() => isMealSessionCutoffEarlier(form, props.editSession))

watch(
  () => [props.modelValue, props.editSession] as const,
  ([open]) => {
    if (open) {
      Object.assign(
        form,
        props.editSession ? mealSessionToForm(props.editSession) : emptyMealSessionForm(),
      )
      validationError.value = null
    }
  },
  { immediate: true },
)

const handleSubmit = (): void => {
  if (props.loading || props.editSession?.status === 'cancelled') return
  validationError.value = validateMealSessionForm(form, props.editSession, Date.now())
  if (!validationError.value) emit('submit', { ...form })
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="editSession ? '編輯訂購餐次' : '新增訂購餐次'"
    :loading="loading"
    :confirm-text="editSession ? '儲存變更' : '確認新增'"
    width="560px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
  >
    <el-form :model="form" label-position="top" :disabled="loading">
      <el-form-item label="供餐日">
        <el-date-picker
          v-model="form.service_date"
          type="date"
          value-format="YYYY-MM-DD"
          :disabled="locked"
          aria-label="供餐日"
        />
      </el-form-item>
      <el-form-item label="餐別">
        <el-select v-model="form.meal_type" :disabled="locked" aria-label="餐別">
          <el-option
            v-for="option in MEAL_TYPE_OPTIONS"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </el-select>
      </el-form-item>
      <p v-if="locked" class="mb-4 text-sm text-gray-500">發布後不能修改供餐日或餐別</p>
      <el-form-item label="收單截止">
        <div class="flex flex-wrap gap-2">
          <el-date-picker
            v-model="form.cutoff_date"
            type="date"
            value-format="YYYY-MM-DD"
            aria-label="收單截止日期"
          />
          <el-time-picker
            v-model="form.cutoff_time"
            format="HH:mm"
            value-format="HH:mm"
            aria-label="收單截止時間"
          />
        </div>
      </el-form-item>
      <p v-if="cutoffEarlier" class="mb-4 text-sm text-amber-600">
        提前截止等同收單，付款中的顧客可能被退款；要立刻停止接單請用收單
      </p>
      <el-form-item label="取餐開始時間（供餐日當天）">
        <el-time-picker
          v-model="form.pickup_start_time"
          format="HH:mm"
          value-format="HH:mm"
          aria-label="取餐開始時間"
        />
      </el-form-item>
      <el-form-item label="取餐結束時間（供餐日當天）">
        <el-time-picker
          v-model="form.pickup_end_time"
          format="HH:mm"
          value-format="HH:mm"
          aria-label="取餐結束時間"
        />
      </el-form-item>
      <p v-if="validationError" role="alert" class="text-sm text-red-600">{{ validationError }}</p>
    </el-form>
  </BaseFormDialog>
</template>
