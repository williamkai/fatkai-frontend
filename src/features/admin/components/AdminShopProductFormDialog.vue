<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'

import type {
  AdminProduct,
  AdminProductCategory,
  AdminProductCreate,
  ProductFormValue,
  ProductImageFormItem,
  ProductVariantFormRow,
} from '../types'

const NAME_MAX_LENGTH = 100
const DESCRIPTION_MAX_LENGTH = 5000

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 編輯時帶入；null 為新增 */
    product?: AdminProduct | null
    categories: AdminProductCategory[]
    uploadImages: (files: File[]) => Promise<ProductImageFormItem[]>
    uploading?: boolean
    loading?: boolean
  }>(),
  { product: null, uploading: false, loading: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: AdminProductCreate): void
  /** 有未儲存變更時要求關閉；由使用端確認後再關閉 */
  (e: 'discard-request'): void
}>()

const isEdit = computed(() => props.product !== null)
const formRef = ref<FormInstance>()

const emptyVariant = (): ProductVariantFormRow => ({
  key: 'new-initial',
  id: null,
  name: '',
  price: null,
  is_listed: true,
})

const toFormValue = (product: AdminProduct | null): ProductFormValue => {
  if (!product) {
    return {
      category_id: null,
      name: '',
      description: '',
      is_listed: false,
      variants: [emptyVariant()],
      images: [],
    }
  }
  return {
    category_id: product.category_id,
    name: product.name,
    description: product.description,
    is_listed: product.is_listed,
    variants: product.variants.map(({ id, name, price, is_listed }) => ({
      key: `id-${id}`,
      id,
      name,
      price,
      is_listed,
    })),
    images: product.images.map(({ file_id, url }) => ({ file_id, url })),
  }
}

const form = reactive<ProductFormValue>(toFormValue(null))
const initialSnapshot = ref('')
const isDirty = computed<boolean>(() => JSON.stringify(form) !== initialSnapshot.value)

watch(
  () => [props.modelValue, props.product] as const,
  ([open]) => {
    if (!open) return
    Object.assign(form, toFormValue(props.product))
    initialSnapshot.value = JSON.stringify(form)
  },
  { immediate: true },
)

/** 停用的分類不可再被選用；編輯時保留商品目前所屬的分類，避免下拉顯示成數字 */
const categoryOptions = computed<AdminProductCategory[]>(() =>
  props.categories.filter(
    (category) => category.is_active || category.id === props.product?.category_id,
  ),
)

const rules: FormRules = {
  // 分類 id 是數字，須指定 type，否則會以預設的字串型別驗證而永遠不通過
  category_id: [{ required: true, type: 'number', message: '請選擇商品分類', trigger: 'change' }],
  name: [
    { required: true, whitespace: true, message: '請輸入商品名稱', trigger: 'blur' },
    { max: NAME_MAX_LENGTH, message: `商品名稱最多 ${NAME_MAX_LENGTH} 字`, trigger: 'blur' },
  ],
}

/** 規格是巢狀清單，不走 el-form 欄位規則；回傳第一個問題供同步提示 */
const variantProblem = (): string | null => {
  const names = form.variants.map((variant) => variant.name.trim().toLowerCase())
  if (names.some((name) => name === '')) return '請填寫每一筆規格的名稱'
  if (new Set(names).size !== names.length) return '規格名稱不可重複'
  if (form.variants.some((variant) => variant.price === null)) return '請填寫每一筆規格的價格'
  return null
}

const toPayload = (): AdminProductCreate => ({
  category_id: form.category_id as number,
  name: form.name.trim(),
  description: form.description.trim(),
  is_listed: form.is_listed,
  variants: form.variants.map((variant) => ({
    ...(variant.id === null ? {} : { id: variant.id }),
    name: variant.name.trim(),
    price: variant.price as number,
    is_listed: variant.is_listed,
  })),
  image_file_ids: form.images.map((image) => image.file_id),
})

const handleSubmit = async (): Promise<void> => {
  if (props.loading || props.uploading || !formRef.value) return
  await formRef.value.validate((valid) => {
    if (!valid) return
    const problem = variantProblem()
    if (problem) {
      ElMessage.warning(problem)
      return
    }
    emit('submit', toPayload())
  })
}

const handleVisibleChange = (visible: boolean): void => {
  // ElDialog also reports false after a parent-driven close has finished.
  if (visible === props.modelValue) return
  if (!visible && isDirty.value) {
    emit('discard-request')
    return
  }
  emit('update:modelValue', visible)
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEdit ? '編輯商品' : '新增商品'"
    :loading="loading"
    :confirm-text="isEdit ? '儲存變更' : '確認新增'"
    :dirty="isDirty"
    width="760px"
    @update:model-value="handleVisibleChange"
    @confirm="handleSubmit"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
      <el-form-item label="商品名稱" prop="name">
        <el-input v-model="form.name" :maxlength="NAME_MAX_LENGTH" placeholder="例如：棒球帽" />
      </el-form-item>
      <el-form-item label="商品分類" prop="category_id">
        <el-select v-model="form.category_id" placeholder="選擇商品分類" class="w-full">
          <el-option
            v-for="category in categoryOptions"
            :key="category.id"
            :label="category.is_active ? category.name : `${category.name}（已停用）`"
            :value="category.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="商品描述" prop="description">
        <el-input
          v-model="form.description"
          type="textarea"
          :rows="4"
          :maxlength="DESCRIPTION_MAX_LENGTH"
          show-word-limit
          placeholder="純文字描述"
        />
      </el-form-item>
      <el-form-item label="規格與價格" required>
        <AdminShopVariantEditor v-model="form.variants" :disabled="loading" />
      </el-form-item>
      <el-form-item label="商品圖片">
        <AdminShopImageEditor
          v-model="form.images"
          :upload="uploadImages"
          :uploading="uploading"
          :disabled="loading"
        />
      </el-form-item>
      <el-form-item label="上架">
        <el-switch v-model="form.is_listed" />
        <p class="ml-3 text-xs text-gray-400">
          上架後前台才看得到；另須分類啟用中，且至少一筆規格上架
        </p>
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
