<script setup lang="ts">
const props = defineProps<{
  modelValue: boolean
  loading: boolean
}>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'submit', trackingNumber: string): void
}>()
const trackingNumber = ref('')
const validationError = ref('')

watch(
  (): boolean => props.modelValue,
  (open: boolean): void => {
    if (open) {
      trackingNumber.value = ''
      validationError.value = ''
    }
  },
)
const submit = (): void => {
  if (props.loading) return
  const value = trackingNumber.value.trim()
  if (value.length < 1 || value.length > 100) {
    validationError.value = '請輸入 1–100 字元的物流追蹤號碼'
    return
  }
  validationError.value = ''
  emit('submit', value)
}
const updateVisible = (value: boolean): void => {
  if (!props.loading) emit('update:modelValue', value)
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    title="訂單出貨"
    confirm-text="確認出貨"
    :loading="loading"
    width="min(92vw, 480px)"
    @update:model-value="updateVisible"
    @confirm="submit"
  >
    <el-form label-position="top" @submit.prevent="submit">
      <el-form-item label="物流追蹤號碼（必填）" :error="validationError">
        <el-input
          v-model="trackingNumber"
          aria-label="物流追蹤號碼"
          :disabled="loading"
          :maxlength="100"
          placeholder="請輸入物流追蹤號碼"
          @keydown.enter.prevent="submit"
        />
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
