<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'

import type { ShippingMethodFormValue } from '../types'

const NAME_MAX_LENGTH = 100
const MONEY_MAX = 9_999_999

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editData?: ShippingMethodFormValue | null
    loading?: boolean
  }>(),
  { editData: null, loading: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: ShippingMethodFormValue): void
}>()

const isEdit = computed(() => props.editData !== null)
const formRef = ref<FormInstance>()
const emptyForm = (): ShippingMethodFormValue => ({
  name: '',
  kind: 'home_delivery',
  store_brand: null,
  fee: 0,
  free_shipping_threshold: null,
  sort_order: 0,
  is_active: true,
})
const form = reactive<ShippingMethodFormValue>(emptyForm())

watch(
  () => [props.modelValue, props.editData] as const,
  ([open]) => {
    if (open) Object.assign(form, props.editData ?? emptyForm())
  },
  { immediate: true },
)
watch(
  () => form.kind,
  (kind) => {
    if (kind === 'home_delivery') form.store_brand = null
  },
)

const rules = computed<FormRules>(() => ({
  name: [
    { required: true, whitespace: true, message: '請輸入貨運方式名稱', trigger: 'blur' },
    { max: NAME_MAX_LENGTH, message: `名稱最多 ${NAME_MAX_LENGTH} 字`, trigger: 'blur' },
  ],
  kind: [
    {
      type: 'enum',
      enum: ['home_delivery', 'store_pickup'],
      required: true,
      message: '請選擇種類',
    },
  ],
  store_brand:
    form.kind === 'store_pickup'
      ? [
          {
            type: 'enum',
            enum: ['seven_eleven', 'family_mart', 'hi_life', 'ok_mart'],
            required: true,
            message: '請選擇超商品牌',
            trigger: 'change',
          },
        ]
      : [],
  fee: [
    {
      type: 'integer',
      required: true,
      min: 0,
      max: MONEY_MAX,
      message: '運費須為 0–9,999,999 的整數',
      trigger: 'change',
    },
  ],
  free_shipping_threshold: [
    {
      type: 'integer',
      min: 0,
      max: MONEY_MAX,
      message: '免運門檻須為 0–9,999,999 的整數',
      trigger: 'change',
    },
  ],
  sort_order: [
    {
      type: 'integer',
      required: true,
      min: 0,
      max: 9999,
      message: '排序須為 0–9999 的整數',
      trigger: 'change',
    },
  ],
}))

const handleSubmit = async (): Promise<void> => {
  if (props.loading || !formRef.value) return
  await formRef.value.validate((valid) => {
    if (valid)
      emit('submit', {
        ...form,
        name: form.name.trim(),
        store_brand: form.kind === 'home_delivery' ? null : form.store_brand,
        // el-input-number 清空會回傳 undefined；PATCH 必須明確送 null 才能清除門檻。
        free_shipping_threshold: form.free_shipping_threshold ?? null,
      })
  })
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEdit ? '編輯貨運方式' : '新增貨運方式'"
    :loading="loading"
    :confirm-text="isEdit ? '儲存變更' : '確認新增'"
    width="520px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
      <el-form-item label="名稱" prop="name">
        <el-input v-model="form.name" :maxlength="NAME_MAX_LENGTH" placeholder="例如：冷凍宅配" />
      </el-form-item>
      <el-form-item label="種類" prop="kind">
        <el-radio-group v-model="form.kind" aria-label="貨運種類">
          <el-radio value="home_delivery">宅配</el-radio>
          <el-radio value="store_pickup">超商取貨</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item v-if="form.kind === 'store_pickup'" label="超商品牌" prop="store_brand">
        <el-select v-model="form.store_brand" placeholder="請選擇超商品牌">
          <el-option label="7-ELEVEN" value="seven_eleven" />
          <el-option label="全家" value="family_mart" />
          <el-option label="萊爾富" value="hi_life" />
          <el-option label="OK" value="ok_mart">
            <span>OK</span>
            <span class="ml-2 text-xs text-gray-400">地圖不支援，顧客無法在地圖選擇 OK 門市</span>
          </el-option>
        </el-select>
        <p v-if="form.store_brand === 'ok_mart'" class="mt-1 text-xs text-gray-400">
          超商地圖不支援 OK，顧客無法在地圖選擇 OK 門市
        </p>
      </el-form-item>
      <el-form-item label="運費（NT$）" prop="fee">
        <el-input-number v-model="form.fee" :min="0" :max="MONEY_MAX" :precision="0" />
      </el-form-item>
      <el-form-item label="免運門檻（NT$，選填）" prop="free_shipping_threshold">
        <el-input-number
          v-model="form.free_shipping_threshold"
          :min="0"
          :max="MONEY_MAX"
          :precision="0"
          placeholder="不提供免運"
        />
        <p class="ml-3 text-xs text-gray-400">留空表示不提供滿額免運</p>
      </el-form-item>
      <el-form-item label="排序（小到大）" prop="sort_order">
        <el-input-number v-model="form.sort_order" :min="0" :max="9999" :precision="0" />
      </el-form-item>
      <el-form-item label="啟用">
        <el-switch v-model="form.is_active" />
        <p class="ml-3 text-xs text-gray-400">停用後顧客無法選用此貨運方式</p>
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
