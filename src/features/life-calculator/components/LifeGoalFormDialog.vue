<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import { LIFE_GOAL_QUANTITY_MAX, LIFE_GOAL_STATUS_OPTIONS } from '../constants'
import type {
  CreateLifeGoalData,
  LifeCalculatorPerson,
  LifeGoal,
  UpdateLifeGoalData,
} from '../types'

const props = defineProps<{
  modelValue: boolean
  editItem?: LifeGoal | null
  people: LifeCalculatorPerson[]
  loading?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: CreateLifeGoalData | UpdateLifeGoalData, id?: number): void
}>()

const formRef = ref<FormInstance>()
const isEditMode = computed(() => !!props.editItem)

interface FormState {
  title: string
  person_id: number | null
  target_date: string | null
  status: LifeGoal['status']
  note: string
  /** 純前端 UI 狀態，不直接送出：控制要不要顯示/送出量化欄位 */
  isQuantified: boolean
  target_quantity: number | null
  current_quantity: number | null
  quantity_unit: string
  quantity_step: number | null
}

const defaultForm = (): FormState => ({
  title: '',
  person_id: null,
  target_date: null,
  status: 'not_started',
  note: '',
  isQuantified: false,
  target_quantity: null,
  current_quantity: null,
  quantity_unit: '',
  quantity_step: null,
})

const formData = reactive<FormState>(defaultForm())

const rules: FormRules = {
  title: [{ required: true, message: '請輸入目標標題', trigger: 'blur' }],
}

const resetForm = (): void => {
  Object.assign(formData, defaultForm())
  formRef.value?.clearValidate()
}

watch(
  () => props.editItem,
  (item) => {
    if (item) {
      formData.title = item.title
      formData.person_id = item.person_id
      formData.target_date = item.target_date
      formData.status = item.status
      formData.note = item.note ?? ''
      formData.isQuantified = item.target_quantity != null
      formData.target_quantity = item.target_quantity
      formData.current_quantity = item.current_quantity
      formData.quantity_unit = item.quantity_unit ?? ''
      formData.quantity_step = item.quantity_step
    } else {
      resetForm()
    }
  },
  { immediate: true },
)

function buildQuantityFields(): Pick<
  CreateLifeGoalData,
  'target_quantity' | 'current_quantity' | 'quantity_unit' | 'quantity_step'
> {
  if (!formData.isQuantified || !formData.target_quantity) {
    return {
      target_quantity: null,
      current_quantity: null,
      quantity_unit: null,
      quantity_step: null,
    }
  }
  return {
    target_quantity: formData.target_quantity,
    current_quantity: formData.current_quantity ?? 0,
    quantity_unit: formData.quantity_unit || null,
    quantity_step: formData.quantity_step ?? 1,
  }
}

const handleSubmit = async (): Promise<void> => {
  if (props.loading || !formRef.value) return
  await formRef.value.validate((valid) => {
    if (!valid) return
    const base = {
      title: formData.title,
      person_id: formData.person_id,
      target_date: formData.target_date,
      status: formData.status,
      note: formData.note || null,
      ...buildQuantityFields(),
    }
    if (isEditMode.value && props.editItem) {
      emit('submit', base as UpdateLifeGoalData, props.editItem.id)
    } else {
      emit('submit', base as CreateLifeGoalData)
    }
  })
}

const handleClose = (): void => {
  if (!props.editItem) resetForm()
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEditMode ? '編輯目標' : '新增目標'"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    :loading="loading"
    width="480px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top">
      <el-form-item label="目標標題" prop="title">
        <el-input v-model="formData.title" placeholder="例如：學會彈鋼琴" maxlength="200" />
      </el-form-item>

      <el-form-item label="綁定對象（選填）">
        <el-select v-model="formData.person_id" placeholder="不指定對象" clearable class="w-full">
          <el-option v-for="p in people" :key="p.id" :label="p.relation_label" :value="p.id" />
        </el-select>
      </el-form-item>

      <el-form-item label="目標日期（選填）">
        <el-date-picker
          v-model="formData.target_date"
          type="date"
          placeholder="選擇目標日期"
          format="YYYY-MM-DD"
          value-format="YYYY-MM-DD"
          class="w-full!"
        />
      </el-form-item>

      <el-form-item label="狀態">
        <el-radio-group v-model="formData.status">
          <el-radio
            v-for="opt in LIFE_GOAL_STATUS_OPTIONS"
            :key="opt.value"
            :value="opt.value"
            border
          >
            {{ opt.label }}
          </el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item label="備註/進度紀錄（選填）">
        <el-input
          v-model="formData.note"
          type="textarea"
          :rows="3"
          maxlength="1000"
          show-word-limit
        />
      </el-form-item>

      <el-form-item label="量化這個目標（選填）">
        <div class="flex w-full items-center gap-2">
          <el-switch v-model="formData.isQuantified" />
          <span class="text-xs text-gray-400 dark:text-gray-500">
            開啟後可設定數量目標，卡片會顯示進度條跟建議配速
          </span>
        </div>
      </el-form-item>

      <template v-if="formData.isQuantified">
        <el-form-item label="目標數量">
          <el-input-number
            v-model="formData.target_quantity"
            :precision="0"
            :max="LIFE_GOAL_QUANTITY_MAX"
            :min="1"
            placeholder="例如 10000"
            class="w-full!"
          />
        </el-form-item>
        <el-form-item label="單位">
          <el-input
            v-model="formData.quantity_unit"
            placeholder="例如：單字、公里、頁"
            maxlength="20"
          />
        </el-form-item>
        <el-form-item label="目前累積量">
          <el-input-number
            v-model="formData.current_quantity"
            :precision="0"
            :max="LIFE_GOAL_QUANTITY_MAX"
            :min="0"
            placeholder="0"
            class="w-full!"
          />
        </el-form-item>
        <el-form-item label="卡片快速加減量的步進值">
          <el-input-number
            v-model="formData.quantity_step"
            :precision="0"
            :max="LIFE_GOAL_QUANTITY_MAX"
            :min="1"
            placeholder="1"
            class="w-full!"
          />
        </el-form-item>
      </template>
    </el-form>
  </BaseFormDialog>
</template>
