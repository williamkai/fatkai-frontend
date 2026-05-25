<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import type { CreateGoalData, GoalItem, UpdateGoalData } from '../types'

const props = defineProps<{
  modelValue: boolean
  editData?: GoalItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'success'): void
}>()

const { createGoal, updateGoal } = useFinanceGoals({ fetchListOnMount: false })

const formRef = ref<FormInstance>()
const isSubmitting = ref(false)
const isEditMode = computed(() => !!props.editData)

const defaultForm = (): CreateGoalData => ({
  name: '',
  target_amount: '0',
  target_date: '',
  note: '',
})

const formData = reactive<CreateGoalData>(defaultForm())
const editStatus = ref<'active' | 'completed' | 'archived'>('active')

const rules: FormRules = {
  name: [{ required: true, message: '請輸入目標名稱', trigger: 'blur' }],
  target_amount: [{ required: true, message: '請輸入目標金額', trigger: 'blur' }],
}

const resetForm = () => {
  Object.assign(formData, defaultForm())
  editStatus.value = 'active'
}

watch(
  () => props.editData,
  (newVal) => {
    if (newVal) {
      formData.name = newVal.name
      formData.target_amount = newVal.target_amount
      formData.target_date = newVal.target_date ?? ''
      formData.note = newVal.note ?? ''
      editStatus.value = newVal.status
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
        const updateData: UpdateGoalData = {
          name: formData.name,
          target_amount: formData.target_amount,
          target_date: formData.target_date || null,
          note: formData.note,
          status: editStatus.value,
        }
        success = await updateGoal(props.editData.id, updateData)
      } else {
        success = await createGoal({
          ...formData,
          target_date: formData.target_date || undefined,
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
    :title="isEditMode ? '編輯儲蓄目標' : '新增儲蓄目標'"
    :loading="isSubmitting"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    width="480px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top">
      <el-form-item label="目標名稱" prop="name">
        <el-input v-model="formData.name" placeholder="例如：緊急備用金" size="large" />
      </el-form-item>

      <div class="grid grid-cols-2 gap-4">
        <el-form-item label="目標金額" prop="target_amount">
          <el-input v-model="formData.target_amount" placeholder="0">
            <template #prefix>$</template>
          </el-input>
        </el-form-item>

        <el-form-item label="目標日期（選填）">
          <el-date-picker
            v-model="formData.target_date"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="選擇日期"
            class="w-full!"
          />
        </el-form-item>
      </div>

      <!-- 狀態（僅編輯模式） -->
      <el-form-item v-if="isEditMode" label="目標狀態">
        <el-select v-model="editStatus" class="w-full!">
          <el-option label="進行中" value="active" />
          <el-option label="已完成" value="completed" />
          <el-option label="已封存" value="archived" />
        </el-select>
      </el-form-item>

      <el-form-item label="備註（選填）">
        <el-input
          v-model="formData.note"
          type="textarea"
          :rows="2"
          placeholder="關於這個目標的說明..."
        />
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
