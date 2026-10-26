<script setup lang="ts">
import { validateImageUpload } from '@/core/utils/imageUpload'
import type { FormInstance, FormRules } from 'element-plus'
import type { CreateExerciseData, ExerciseItem } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editData?: ExerciseItem | null
    loading?: boolean
    /** 新增模式下是否顯示代表圖片欄位（需有上傳權限且走線上建立，由頁面 composable 判斷） */
    canAttachImage?: boolean
  }>(),
  { loading: false, canAttachImage: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  /** imageFile：新增時一併選的代表圖片，未選或不可附圖時為 null */
  (e: 'submit', data: CreateExerciseData, imageFile: File | null): void
}>()

const formRef = ref<FormInstance>()
const isEditMode = computed(() => !!props.editData)
const imageFile = ref<File | null>(null)
const showImageField = computed(() => !isEditMode.value && props.canAttachImage)

// 表單層級的同步輸入驗證（known-design §4 例外），不合規的檔案不寫回欄位
const handleImageSelect = (file: File): void => {
  const validationError = validateImageUpload(file)
  if (validationError) {
    ElMessage.warning(validationError)
    return
  }
  imageFile.value = file
}

const formData = reactive<CreateExerciseData>({
  name: '',
  part: '',
  exercise_type: '',
  description: '',
})

const PART_OPTIONS = ['胸', '背', '腿', '肩', '手', '核心', '全身', '有氧']
const TYPE_OPTIONS = ['槓鈴', '啞鈴', '機械', '自重', '繩索', '其他']

const NAME_MAX_LENGTH = 100
const TYPE_MAX_LENGTH = 50
const DESCRIPTION_MAX_LENGTH = 1000

const rules = reactive<FormRules>({
  name: [
    { required: true, whitespace: true, message: '請輸入動作名稱', trigger: 'blur' },
    { max: NAME_MAX_LENGTH, message: `動作名稱最多 ${NAME_MAX_LENGTH} 字`, trigger: 'blur' },
  ],
  part: [{ required: true, message: '請選擇訓練部位', trigger: 'change' }],
  exercise_type: [
    { max: TYPE_MAX_LENGTH, message: `器材類型最多 ${TYPE_MAX_LENGTH} 字`, trigger: 'change' },
  ],
  description: [
    {
      max: DESCRIPTION_MAX_LENGTH,
      message: `描述最多 ${DESCRIPTION_MAX_LENGTH} 字`,
      trigger: 'blur',
    },
  ],
})

const resetForm = (): void => {
  imageFile.value = null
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

const handleSubmit = async (): Promise<void> => {
  if (props.loading || !formRef.value) return
  await formRef.value.validate((valid) => {
    if (!valid) return
    emit('submit', { ...formData }, showImageField.value ? imageFile.value : null)
  })
}

const handleDialogClose = (): void => {
  if (!props.editData) resetForm()
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEditMode ? '編輯動作' : '新增動作'"
    :loading="loading"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    width="500px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleDialogClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top" class="mt-1">
      <p
        v-if="!isEditMode"
        class="mb-4 text-sm leading-relaxed text-amber-800 dark:text-amber-200/90 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 rounded-xl px-3 py-2.5"
      >
        新增後將進入<strong>公開資料庫</strong>（Wiki），其他登入使用者可檢視與編輯。同時系統會自動為你建立一份私人副本，供健身紀錄使用。
      </p>
      <el-form-item label="動作名稱" prop="name">
        <el-input
          :maxlength="NAME_MAX_LENGTH"
          v-model="formData.name"
          placeholder="例如：平板槓鈴臥推"
          size="large"
        />
      </el-form-item>

      <el-form-item v-if="showImageField" label="代表圖片（選填）">
        <BaseImagePickField
          :model-value="imageFile"
          :disabled="loading"
          @update:model-value="imageFile = $event"
          @select="handleImageSelect"
        />
      </el-form-item>

      <div class="grid grid-cols-2 gap-4">
        <el-form-item label="訓練部位" prop="part">
          <el-select v-model="formData.part" placeholder="請選擇" class="w-full!" filterable>
            <el-option v-for="opt in PART_OPTIONS" :key="opt" :label="opt" :value="opt" />
          </el-select>
        </el-form-item>

        <el-form-item label="器材類型" prop="exercise_type">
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
          :maxlength="DESCRIPTION_MAX_LENGTH"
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
