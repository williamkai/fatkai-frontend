<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import type { BudgetItem, CreateBudgetData, UpdateBudgetData } from '../types'

const props = defineProps<{
  modelValue: boolean
  editData?: BudgetItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'success'): void
}>()

const { createBudget, updateBudget } = useFinanceBudgets({ fetchListOnMount: false })

const formRef = ref<FormInstance>()
const isSubmitting = ref(false)
const isEditMode = computed(() => !!props.editData)

const defaultForm = (): CreateBudgetData => ({
  name: '',
  period_type: 'monthly',
  billing_start_day: 1,
  total_limit_amount: '',
  is_active: true,
  items: [],
})

const formData = reactive<CreateBudgetData>(defaultForm())

const rules: FormRules = {
  name: [{ required: true, message: '請輸入預算名稱', trigger: 'blur' }],
  period_type: [{ required: true, message: '請選擇週期類型', trigger: 'change' }],
}

const resetForm = () => {
  Object.assign(formData, defaultForm())
}

watch(
  () => props.editData,
  (newVal) => {
    if (newVal) {
      formData.name = newVal.name
      formData.period_type = newVal.period_type
      formData.billing_start_day = newVal.billing_start_day
      formData.total_limit_amount = newVal.total_limit_amount ?? ''
      formData.is_active = newVal.is_active
    } else {
      resetForm()
    }
  },
  { immediate: true },
)

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    isSubmitting.value = true
    try {
      let success = false
      if (isEditMode.value && props.editData?.id) {
        const updateData: UpdateBudgetData = {
          name: formData.name,
          billing_start_day: formData.billing_start_day,
          total_limit_amount: formData.total_limit_amount || undefined,
          is_active: formData.is_active,
        }
        success = await updateBudget(props.editData.id, updateData)
      } else {
        success = await createBudget({
          ...formData,
          total_limit_amount: formData.total_limit_amount || undefined,
        })
      }
      if (success) {
        emit('success')
        emit('update:modelValue', false)
      }
    } finally {
      isSubmitting.value = false
    }
  })
}

const handleClose = () => {
  if (!props.editData) resetForm()
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEditMode ? '編輯預算' : '新增預算'"
    :loading="isSubmitting"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    width="500px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top">
      <el-form-item label="預算名稱" prop="name">
        <el-input v-model="formData.name" placeholder="例如：2026年5月生活費" size="large" />
      </el-form-item>

      <div class="grid grid-cols-2 gap-4">
        <el-form-item label="週期類型" prop="period_type">
          <el-select v-model="formData.period_type" class="w-full!" :disabled="isEditMode">
            <el-option label="月預算" value="monthly" />
            <el-option label="年預算" value="yearly" />
          </el-select>
        </el-form-item>

        <el-form-item label="起始日（每月幾號）">
          <el-input-number
            v-model="formData.billing_start_day"
            :min="1"
            :max="28"
            :controls="false"
            class="w-full!"
            placeholder="1"
          />
        </el-form-item>
      </div>

      <el-form-item label="總上限金額（選填，留空為不限制）">
        <el-input v-model="formData.total_limit_amount" placeholder="例如：30000">
          <template #prefix>$</template>
        </el-input>
      </el-form-item>

      <el-form-item label="狀態">
        <el-switch
          v-model="formData.is_active"
          active-text="啟用"
          inactive-text="停用"
        />
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
