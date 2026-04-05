<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import { useExerciseList } from '../composables/useExerciseList'
import type { CreateExerciseData, ExerciseItem } from '../types'

const props = defineProps<{
  modelValue: boolean
  editData?: ExerciseItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'success'): void
}>()

const { createExercise, updateExercise } = useExerciseList()

const formRef = ref<FormInstance>()
const isSubmitting = ref(false)
const isEditMode = computed(() => !!props.editData)

const formData = reactive<CreateExerciseData>({
  name: '',
  part: '',
  exercise_type: '',
  description: '',
})

const PART_OPTIONS = ['胸', '背', '腿', '肩', '手', '核心', '全身', '有氧']
const TYPE_OPTIONS = ['槓鈴', '啞鈴', '機械', '自重', '繩索', '其他']

const rules = reactive<FormRules>({
  name: [{ required: true, message: '請輸入動作名稱', trigger: 'blur' }],
  part: [{ required: true, message: '請選擇訓練部位', trigger: 'change' }],
})

const resetForm = () => {
  formData.name = ''
  formData.part = ''
  formData.exercise_type = ''
  formData.description = ''
}

watch(
  () => props.editData,
  (newVal) => {
    if (newVal) {
      formData.name = newVal.name
      formData.part = newVal.part || ''
      formData.exercise_type = newVal.exercise_type || ''
      formData.description = newVal.description || ''
    } else {
      resetForm()
    }
  },
  { immediate: true },
)

const handleSubmit = async () => {
  if (!formRef.value) return

  await formRef.value.validate(async (valid) => {
    if (valid) {
      isSubmitting.value = true
      try {
        let success = false

        if (isEditMode.value && props.editData?.id) {
          success = await updateExercise(props.editData.id, formData)
        } else {
          success = await createExercise(formData)
        }

        if (success) {
          emit('success')
          emit('update:modelValue', false)
        }
      } finally {
        isSubmitting.value = false
      }
    }
  })
}

const handleDialogClose = () => {
  if (!props.editData) resetForm()
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEditMode ? '編輯動作' : '新增動作'"
    :loading="isSubmitting"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    width="500px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleDialogClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top" class="mt-1">
      <el-form-item label="動作名稱" prop="name">
        <el-input v-model="formData.name" placeholder="例如：平板槓鈴臥推" size="large" />
      </el-form-item>

      <div class="grid grid-cols-2 gap-4">
        <el-form-item label="訓練部位" prop="part">
          <el-select v-model="formData.part" placeholder="請選擇" class="w-full!" filterable>
            <el-option v-for="opt in PART_OPTIONS" :key="opt" :label="opt" :value="opt" />
          </el-select>
        </el-form-item>

        <el-form-item label="器材類型" prop="type">
          <el-select
            v-model="formData.exercise_type"
            placeholder="選填"
            class="w-full!"
            allow-create
            filterable
            default-first-option
          >
            <el-option v-for="opt in TYPE_OPTIONS" :key="opt" :label="opt" :value="opt" />
          </el-select>
        </el-form-item>
      </div>

      <el-form-item label="筆記與描述" prop="description">
        <el-input
          v-model="formData.description"
          type="textarea"
          :rows="3"
          placeholder="例如：握距與肩同寬，注意手肘角度..."
        />
      </el-form-item>
    </el-form>

    <template #footer-left>
      <span v-if="isEditMode">編輯模式</span>
      <span v-else>新增模式</span>
    </template>
  </BaseFormDialog>
</template>
