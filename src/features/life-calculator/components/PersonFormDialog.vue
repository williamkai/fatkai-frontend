<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import { formatDateLocal, todayTpeYmd } from '@/core/utils/date'
import { GENDER_OPTIONS, getDefaultExpectedAge } from '../constants'
import type {
  CreateLifeCalculatorPersonData,
  LifeCalculatorPerson,
  PersonGender,
  UpdateLifeCalculatorPersonData,
} from '../types'

const props = defineProps<{
  modelValue: boolean
  editItem?: LifeCalculatorPerson | null
  loading?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (
    e: 'submit',
    data: CreateLifeCalculatorPersonData | UpdateLifeCalculatorPersonData,
    id?: number,
  ): void
}>()

const formRef = ref<FormInstance>()
const isEditMode = computed(() => !!props.editItem)

interface FormState {
  relation_label: string
  birthday: string | null
  gender: CreateLifeCalculatorPersonData['gender']
  expected_age: number | null
}

const defaultForm = (): FormState => ({
  relation_label: '',
  birthday: null,
  gender: null,
  expected_age: null,
})

const formData = reactive<FormState>(defaultForm())

const rules: FormRules = {
  relation_label: [{ required: true, message: '請輸入關係/稱謂', trigger: 'blur' }],
  birthday: [{ required: true, message: '請選擇生日', trigger: 'change' }],
}

const expectedAgePlaceholder = computed<string>(
  () => `不填則預設 ${getDefaultExpectedAge(formData.gender)} 歲（依性別平均餘命）`,
)

const resetForm = (): void => {
  Object.assign(formData, defaultForm())
  formRef.value?.clearValidate()
}

watch(
  () => props.editItem,
  (item) => {
    if (item) {
      formData.relation_label = item.relation_label
      formData.birthday = item.birthday
      formData.gender = item.gender
      formData.expected_age = item.expected_age
    } else {
      resetForm()
    }
  },
  { immediate: true },
)

const handleSubmit = async (): Promise<void> => {
  if (props.loading || !formRef.value) return
  await formRef.value.validate((valid) => {
    if (!valid || !formData.birthday) return
    if (isEditMode.value && props.editItem) {
      const data: UpdateLifeCalculatorPersonData = {
        relation_label: formData.relation_label,
        birthday: formData.birthday,
        gender: formData.gender,
        expected_age: formData.expected_age,
      }
      emit('submit', data, props.editItem.id)
    } else {
      const data: CreateLifeCalculatorPersonData = {
        relation_label: formData.relation_label,
        birthday: formData.birthday,
        gender: formData.gender,
        expected_age: formData.expected_age,
      }
      emit('submit', data)
    }
  })
}

const handleClose = (): void => {
  if (!props.editItem) resetForm()
}

/** 生日不可晚於今天（後端 schema 同樣會擋，這裡先在 UI 層擋掉無意義的未來日期） */
const disableFutureDate = (day: Date): boolean => formatDateLocal(day) > todayTpeYmd()
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEditMode ? '編輯追蹤對象' : '新增追蹤對象'"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    :loading="loading"
    width="480px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top">
      <el-form-item label="關係/稱謂" prop="relation_label">
        <el-input
          v-model="formData.relation_label"
          placeholder="例如：自己、媽媽、阿公"
          maxlength="50"
        />
      </el-form-item>

      <el-form-item label="生日" prop="birthday">
        <el-date-picker
          v-model="formData.birthday"
          type="date"
          placeholder="選擇生日"
          format="YYYY-MM-DD"
          value-format="YYYY-MM-DD"
          :disabled-date="disableFutureDate"
          class="w-full!"
        />
      </el-form-item>

      <el-form-item label="性別（選填，供之後平均餘命查表使用）">
        <el-radio-group
          :model-value="formData.gender ?? undefined"
          @update:model-value="(v) => (formData.gender = (v as PersonGender | undefined) ?? null)"
        >
          <el-radio v-for="opt in GENDER_OPTIONS" :key="opt.value" :value="opt.value" border>
            {{ opt.label }}
          </el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item label="預計活到幾歲（選填）">
        <el-input-number
          v-model="formData.expected_age"
          :min="1"
          :max="150"
          :precision="0"
          :placeholder="expectedAgePlaceholder"
          controls-position="right"
          class="w-full!"
        />
        <p class="mt-1 text-xs text-gray-400 dark:text-gray-500">{{ expectedAgePlaceholder }}</p>
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
