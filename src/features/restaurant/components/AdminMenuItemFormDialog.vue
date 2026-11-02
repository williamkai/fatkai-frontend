<script setup lang="ts">
import type { FormInstance, FormItemRule, FormRules } from 'element-plus'

import { validateImageUpload } from '@/core/utils/imageUpload'

import { MENU_ITEM_INPUT } from '../constants/menuItemInput'
import type { MenuItemFormValue } from '../types'
import { emptyMenuItemForm } from '../utils/menuItemForm'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 編輯時帶入；null 為新增 */
    editData?: MenuItemFormValue | null
    loading?: boolean
  }>(),
  { editData: null, loading: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: MenuItemFormValue, imageFile: File | null): void
}>()

const isEdit = computed<boolean>(() => props.editData !== null)
const formRef = ref<FormInstance>()
const form = reactive<MenuItemFormValue>(emptyMenuItemForm())
const imageFile = ref<File | null>(null)

/** 表單層級的同步驗證；無效檔案不取代原先選取的圖片。 */
const handleImageSelect = (file: File): void => {
  const validationError = validateImageUpload(file)
  if (validationError) {
    ElMessage.warning(validationError)
    return
  }
  imageFile.value = file
}

watch(
  () => [props.modelValue, props.editData] as const,
  ([open]) => {
    imageFile.value = null
    if (open) Object.assign(form, props.editData ?? emptyMenuItemForm())
  },
  { immediate: true },
)

const rangeRule = (label: string, min: number, max: number, integer = false): FormItemRule => ({
  trigger: 'change',
  validator: (_rule, value: unknown, callback) => {
    if (typeof value !== 'number' || Number.isNaN(value)) {
      callback(new Error(`請輸入${label}`))
    } else if (integer && !Number.isInteger(value)) {
      callback(new Error(`${label}必須為整數`))
    } else if (value < min || value > max) {
      callback(new Error(`${label}需介於 ${min}～${max}`))
    } else {
      callback()
    }
  },
})

const { price, calories, macros, sodium } = MENU_ITEM_INPUT

const rules: FormRules = {
  name: [
    {
      trigger: 'blur',
      validator: (_rule, value: unknown, callback) => {
        const trimmed = typeof value === 'string' ? value.trim() : ''
        if (!trimmed) callback(new Error('請輸入菜色名稱'))
        else if (trimmed.length > MENU_ITEM_INPUT.nameMaxLength)
          callback(new Error(`名稱最多 ${MENU_ITEM_INPUT.nameMaxLength} 字`))
        else callback()
      },
    },
  ],
  description: [
    {
      max: MENU_ITEM_INPUT.descriptionMaxLength,
      message: `說明最多 ${MENU_ITEM_INPUT.descriptionMaxLength} 字`,
      trigger: 'blur',
    },
  ],
  price: [rangeRule('價格', price.min, price.max, true)],
  calories: [rangeRule('熱量', calories.min, calories.max)],
  protein: [rangeRule('蛋白質', macros.min, macros.max)],
  fat: [rangeRule('脂肪', macros.min, macros.max)],
  carbohydrates: [rangeRule('碳水', macros.min, macros.max)],
  sodium: [rangeRule('鈉', sodium.min, sodium.max, true)],
}

const nutritionFields = [
  { prop: 'calories', label: '熱量（kcal）', input: calories },
  { prop: 'protein', label: '蛋白質（g）', input: macros },
  { prop: 'fat', label: '脂肪（g）', input: macros },
  { prop: 'carbohydrates', label: '碳水（g）', input: macros },
  { prop: 'sodium', label: '鈉（mg）', input: sodium },
] as const

const handleSubmit = async (): Promise<void> => {
  if (props.loading || !formRef.value) return
  await formRef.value.validate((valid) => {
    if (valid) emit('submit', { ...form }, isEdit.value ? null : imageFile.value)
  })
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEdit ? '編輯菜色' : '新增菜色'"
    :loading="loading"
    :confirm-text="isEdit ? '儲存變更' : '確認新增'"
    width="560px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
      <el-form-item label="名稱" prop="name">
        <el-input
          v-model="form.name"
          :maxlength="MENU_ITEM_INPUT.nameMaxLength"
          show-word-limit
          placeholder="例如：雞腿便當"
        />
      </el-form-item>
      <el-form-item v-if="!isEdit" label="代表圖片（選填）">
        <BaseImagePickField v-model="imageFile" :disabled="loading" @select="handleImageSelect" />
      </el-form-item>
      <el-form-item label="說明" prop="description">
        <el-input
          v-model="form.description"
          type="textarea"
          :rows="2"
          :maxlength="MENU_ITEM_INPUT.descriptionMaxLength"
          show-word-limit
          placeholder="選填"
        />
      </el-form-item>
      <el-form-item label="價格（元）" prop="price">
        <el-input-number
          v-model="form.price"
          :min="price.min"
          :max="price.max"
          :precision="price.precision"
          :step="price.step"
        />
      </el-form-item>

      <p class="mb-2 text-xs text-gray-400">每份營養素（由餐廳自行核算）</p>
      <div class="grid grid-cols-2 gap-x-4">
        <el-form-item
          v-for="field in nutritionFields"
          :key="field.prop"
          :label="field.label"
          :prop="field.prop"
        >
          <el-input-number
            v-model="form[field.prop]"
            :min="field.input.min"
            :max="field.input.max"
            :precision="field.input.precision"
            :step="field.input.step"
            controls-position="right"
            class="!w-full"
          />
        </el-form-item>
      </div>

      <el-form-item label="啟用">
        <el-switch v-model="form.is_active" />
        <p class="ml-3 text-xs text-gray-400">停用只擋之後加入訂購餐次，已加入餐次的銷售不受影響</p>
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
