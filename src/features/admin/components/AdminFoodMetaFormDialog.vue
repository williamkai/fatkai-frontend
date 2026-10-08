<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'

import type { FoodOptionItem } from '@/features/food-library/types'

import type { FoodMetaFormValue } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** vendor 多一個通路類型欄位 */
    kind: 'vendor' | 'category'
    /** 編輯時帶入；null 為新增。代碼建立後不可改 */
    editData?: FoodMetaFormValue | null
    channelOptions?: FoodOptionItem[]
    loading?: boolean
  }>(),
  { editData: null, channelOptions: () => [], loading: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: FoodMetaFormValue): void
}>()

const label = computed(() => (props.kind === 'vendor' ? '廠商' : '分類'))
const isEdit = computed(() => props.editData !== null)
const formRef = ref<FormInstance>()

const emptyForm = (): FoodMetaFormValue => ({
  code: '',
  name: '',
  channel: '',
  sort_order: 0,
  is_active: true,
})
const form = reactive<FoodMetaFormValue>(emptyForm())

watch(
  () => [props.modelValue, props.editData] as const,
  ([open]) => {
    if (open) Object.assign(form, props.editData ?? emptyForm())
  },
  { immediate: true },
)

const rules = computed<FormRules>(() => ({
  code: [
    { required: true, message: '請輸入代碼', trigger: 'blur' },
    {
      pattern: /^[a-z][a-z0-9_]{1,29}$/,
      message: '小寫英文開頭，只能含小寫英數與底線，2–30 字',
      trigger: 'blur',
    },
  ],
  name: [{ required: true, message: `請輸入${label.value}名稱`, trigger: 'blur' }],
  channel:
    props.kind === 'vendor'
      ? [{ required: true, message: '請選擇通路類型', trigger: 'change' }]
      : [],
}))

const handleSubmit = async (): Promise<void> => {
  if (props.loading || !formRef.value) return
  await formRef.value.validate((valid) => {
    if (valid) emit('submit', { ...form })
  })
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="`${isEdit ? '編輯' : '新增'}${label}`"
    :loading="loading"
    :confirm-text="isEdit ? '儲存變更' : '確認新增'"
    width="480px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
      <el-form-item label="代碼" prop="code">
        <el-input v-model="form.code" :disabled="isEdit" placeholder="例如：family_mart" />
        <p class="mt-1 text-xs text-gray-400">穩定代碼，匯入檔以它辨識，建立後不可修改</p>
      </el-form-item>
      <el-form-item label="名稱" prop="name">
        <el-input
          v-model="form.name"
          :placeholder="kind === 'vendor' ? '例如：全家' : '例如：飯糰壽司'"
        />
      </el-form-item>
      <el-form-item v-if="kind === 'vendor'" label="通路類型" prop="channel">
        <el-select v-model="form.channel" placeholder="選擇通路類型" class="w-full">
          <el-option
            v-for="option in channelOptions"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="排序（小到大）" prop="sort_order">
        <el-input-number v-model="form.sort_order" :min="0" :max="9999" :precision="0" />
      </el-form-item>
      <el-form-item label="啟用">
        <el-switch v-model="form.is_active" />
        <p class="ml-3 text-xs text-gray-400">停用後不可再被食物選用，既有食物不受影響</p>
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
