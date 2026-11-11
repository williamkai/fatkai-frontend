<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'

import type { ProductCategoryFormValue } from '../types'

const NAME_MAX_LENGTH = 50

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 編輯時帶入；null 為新增 */
    editData?: ProductCategoryFormValue | null
    loading?: boolean
  }>(),
  { editData: null, loading: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: ProductCategoryFormValue): void
}>()

const isEdit = computed(() => props.editData !== null)
const formRef = ref<FormInstance>()

const emptyForm = (): ProductCategoryFormValue => ({ name: '', sort_order: 0, is_active: true })
const form = reactive<ProductCategoryFormValue>(emptyForm())

watch(
  () => [props.modelValue, props.editData] as const,
  ([open]) => {
    if (open) Object.assign(form, props.editData ?? emptyForm())
  },
  { immediate: true },
)

const rules: FormRules = {
  name: [
    { required: true, whitespace: true, message: '請輸入分類名稱', trigger: 'blur' },
    { max: NAME_MAX_LENGTH, message: `分類名稱最多 ${NAME_MAX_LENGTH} 字`, trigger: 'blur' },
  ],
}

const handleSubmit = async (): Promise<void> => {
  if (props.loading || !formRef.value) return
  await formRef.value.validate((valid) => {
    if (valid) emit('submit', { ...form, name: form.name.trim() })
  })
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEdit ? '編輯商品分類' : '新增商品分類'"
    :loading="loading"
    :confirm-text="isEdit ? '儲存變更' : '確認新增'"
    width="480px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
      <el-form-item label="名稱" prop="name">
        <el-input v-model="form.name" :maxlength="NAME_MAX_LENGTH" placeholder="例如：冷凍食品" />
      </el-form-item>
      <el-form-item label="排序（小到大）" prop="sort_order">
        <el-input-number v-model="form.sort_order" :min="0" :max="9999" :precision="0" />
      </el-form-item>
      <el-form-item label="啟用">
        <el-switch v-model="form.is_active" />
        <p class="ml-3 text-xs text-gray-400">停用後前台不顯示此分類與其商品，也不可再被商品選用</p>
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
