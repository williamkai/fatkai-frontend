<script setup lang="ts">
import { ref, reactive, watch, computed } from 'vue'
import { type FormInstance, type FormRules, ElMessage } from 'element-plus'
import { exerciseAPI, type ExerciseItem, type CreateExerciseData } from '@/api/exercise'

const props = defineProps<{
  modelValue: boolean
  editData?: ExerciseItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'success'): void
}>()

const formRef = ref<FormInstance>()
const isSubmitting = ref(false)
const isEditMode = computed(() => !!props.editData)

const formData = reactive<CreateExerciseData>({
  name: '',
  part: '',
  type: '',
  description: '',
})

// 常用選項 (可替換為後端 API 選項)
const PART_OPTIONS = ['胸', '背', '腿', '肩', '手', '核心', '全身', '有氧']
const TYPE_OPTIONS = ['槓鈴', '啞鈴', '機械', '自重', '繩索', '其他']

const rules = reactive<FormRules>({
  name: [{ required: true, message: '請輸入動作名稱', trigger: 'blur' }],
  part: [{ required: true, message: '請選擇訓練部位', trigger: 'change' }],
})

const resetForm = () => {
  formData.name = ''
  formData.part = ''
  formData.type = ''
  formData.description = ''
}

watch(
  () => props.editData,
  (newVal) => {
    if (newVal) {
      formData.name = newVal.name
      formData.part = newVal.part || ''
      formData.type = newVal.type || ''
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
        if (isEditMode.value && props.editData?.id) {
          await exerciseAPI.update(props.editData.id, formData)
          ElMessage.success('更新成功')
        } else {
          await exerciseAPI.create(formData)
          ElMessage.success('新增成功')
        }
        emit('success')
        emit('update:modelValue', false)
      } catch (error) {
        console.error(error)
      } finally {
        isSubmitting.value = false
      }
    }
  })
}

const handleClose = () => {
  emit('update:modelValue', false)
  if (!props.editData) resetForm()
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="isEditMode ? '編輯動作' : '新增動作'"
    width="90%"
    align-center
    destroy-on-close
    class="!w-full !h-full md:!w-[500px] md:!h-auto md:!rounded-2xl !bg-white dark:!bg-zinc-900 custom-exercise-dialog"
    @close="handleClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top" class="mt-2">
      <el-form-item label="動作名稱" prop="name">
        <el-input v-model="formData.name" placeholder="例如：平板槓鈴臥推" size="large" />
      </el-form-item>

      <div class="grid grid-cols-2 gap-4">
        <el-form-item label="訓練部位" prop="part">
          <el-select v-model="formData.part" placeholder="請選擇" class="!w-full">
            <el-option v-for="opt in PART_OPTIONS" :key="opt" :label="opt" :value="opt" />
          </el-select>
        </el-form-item>

        <el-form-item label="器材類型" prop="type">
          <el-select
            v-model="formData.type"
            placeholder="選填"
            class="!w-full"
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

    <template #footer>
      <div class="flex justify-end gap-3">
        <el-button @click="handleClose">取消</el-button>
        <el-button type="primary" :loading="isSubmitting" @click="handleSubmit">
          {{ isEditMode ? '儲存變更' : '確認新增' }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<style>
/* ==================================================
   本地化樣式修正 (只針對 custom-food-dialog 生效)
   ================================================== */

/* 1. 修正 Label 顏色 (暗色模式) */
.dark .custom-exercise-dialog .el-form-item__label {
  color: #e4e4e7 !important; /* zinc-200 */
}

/* 2. 修正所有 Input 與 Textarea 的背景與邊框 */
.dark .custom-exercise-dialog .el-input__wrapper,
.dark .custom-exercise-dialog .el-textarea__inner {
  background-color: #27272a !important; /* zinc-800 */
  box-shadow: 0 0 0 1px #3f3f46 inset !important; /* zinc-700 */
}

/* 3. 修正 Input 聚焦時的顏色 */
.dark .custom-exercise-dialog .el-input__wrapper.is-focus {
  box-shadow: 0 0 0 1px #6366f1 inset !important; /* indigo-500 */
}

/* 4. 修正 Input 內部的文字顏色 */
.dark .custom-exercise-dialog .el-input__inner {
  color: white !important;
}

/* 5. 修正數字輸入框的左右加減按鈕 */
.dark .custom-exercise-dialog .el-input-number__decrease,
.dark .custom-exercise-dialog .el-input-number__increase {
  background-color: #18181b !important; /* zinc-950 */
  color: #a1a1aa !important; /* zinc-400 */
  border-color: #3f3f46 !important; /* zinc-700 */
}
.dark .custom-exercise-dialog .el-input-number__decrease:hover,
.dark .custom-exercise-dialog .el-input-number__increase:hover {
  color: #6366f1 !important; /* indigo-500 */
}

/* 6. 修正標題與 Header */
.custom-exercise-dialog .el-dialog__title {
  font-size: 1.25rem;
  font-weight: 900;
  color: #111827;
}
.dark .custom-exercise-dialog .el-dialog__title {
  color: #f3f4f6;
}
.custom-exercise-dialog .el-dialog__headerbtn .el-dialog__close {
  color: #9ca3af;
}
.custom-exercise-dialog .el-dialog__headerbtn .el-dialog__close:hover {
  color: #6366f1;
}

/* 7. 修正下拉選單 (Select) 的字體顏色 */
/* 注意：Select 下拉選單因為是另外生成的 Popper，通常不受 dialog class 控制，
   但如果只是要改輸入框本身的顯示，上面的 Input 規則已經涵蓋了。
   如果要改「彈出來的選單」，那個真的必須寫在全域，
   但目前這樣改應該已經解決 90% 的「白底黑字」衝突了。 */
</style>
