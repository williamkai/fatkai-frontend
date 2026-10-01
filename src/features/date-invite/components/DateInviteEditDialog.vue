<script setup lang="ts">
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import { formatDateLocal, toTpeCalendarDateYmd } from '@/core/utils/date'
import type { FormInstance, FormRules } from 'element-plus'
import type { Invite, UpdateInviteData } from '../types'
import { encodeTpeDayBoundary } from '../utils/inviteDateTime'

const props = defineProps<{
  modelValue: boolean
  invite: Invite
  loading?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: UpdateInviteData): void
}>()

interface FormState {
  title: string
  startDate: string
  endDate: string
}

const formRef = ref<FormInstance>()
const formData = reactive<FormState>({
  title: '',
  startDate: '',
  endDate: '',
})
const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

const rules: FormRules = {
  title: [{ required: true, message: '請輸入任務標題', trigger: 'blur' }],
  startDate: [{ required: true, message: '請選擇開始日期', trigger: 'change' }],
  endDate: [{ required: true, message: '請選擇結束日期', trigger: 'change' }],
}

function hydrateForm(): void {
  formData.title = props.invite.title
  formData.startDate = toTpeCalendarDateYmd(props.invite.available_start_at)
  formData.endDate = toTpeCalendarDateYmd(props.invite.available_end_at)
  formRef.value?.clearValidate()
}

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) hydrateForm()
  },
  { immediate: true },
)

watch(
  () => props.invite,
  () => {
    if (props.modelValue) hydrateForm()
  },
)

watch(
  () => formData.startDate,
  (startDate) => {
    if (startDate && formData.endDate && formData.endDate < startDate) {
      formData.endDate = startDate
    }
  },
)

function disabledStartDate(date: Date): boolean {
  return formatDateLocal(date) < toTpeCalendarDateYmd(new Date().toISOString())
}

function disabledEndDate(date: Date): boolean {
  if (disabledStartDate(date)) return true
  if (!formData.startDate) return false
  return formatDateLocal(date) < formData.startDate
}

async function handleSubmit(): Promise<void> {
  if (props.loading || !formRef.value) return
  await formRef.value.validate((valid) => {
    if (!valid || !formData.startDate || !formData.endDate) return
    emit('submit', {
      title: formData.title,
      available_start_at: encodeTpeDayBoundary(formData.startDate, 'start'),
      available_end_at: encodeTpeDayBoundary(formData.endDate, 'end'),
    })
  })
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    title="編輯約會邀請"
    confirm-text="儲存變更"
    :loading="loading"
    width="560px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top">
      <el-form-item label="任務標題" prop="title">
        <el-input
          v-model="formData.title"
          data-test="invite-title"
          placeholder="例如：週末想約你"
          maxlength="200"
        />
      </el-form-item>

      <div class="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
        <el-form-item label="可赴約開始日期" prop="startDate">
          <el-date-picker
            v-model="formData.startDate"
            data-test="invite-start-date"
            type="date"
            placeholder="開始日期"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            :disabled-date="disabledStartDate"
            :editable="false"
            :placement="pickerPlacement"
            :teleported="true"
            :popper-options="pickerPopperOptions"
            class="w-full!"
          />
        </el-form-item>

        <el-form-item label="可赴約結束日期" prop="endDate">
          <el-date-picker
            v-model="formData.endDate"
            data-test="invite-end-date"
            type="date"
            placeholder="結束日期"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            :disabled-date="disabledEndDate"
            :editable="false"
            :placement="pickerPlacement"
            :teleported="true"
            :popper-options="pickerPopperOptions"
            class="w-full!"
          />
        </el-form-item>
      </div>
      <p class="-mt-2 mb-3 text-xs text-gray-400">
        已有訪客回覆的時段不可被排除在新的可赴約區間之外。
      </p>

      <p class="text-xs text-gray-400">候選地點與受邀者不會因這次修改而變更。</p>
    </el-form>
  </BaseFormDialog>
</template>
