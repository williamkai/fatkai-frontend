<script setup lang="ts">
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import { formatDateLocal, toTpeCalendarDateYmd } from '@/core/utils/date'
import type { FormInstance, FormRules } from 'element-plus'
import CuteStepsEditor from '../components/CuteStepsEditor.vue'
import LocationMultiSelect from '../components/LocationMultiSelect.vue'
import { DATE_INVITE_STYLE_OPTIONS } from '../constants'
import { useDateInviteEditor } from '../composables/useDateInviteEditor'
import { DEFAULT_CUTE_STYLE_EXTRA } from '../utils/cuteStyleExtra'
import { encodeTpeDayBoundary } from '../utils/inviteDateTime'
import type {
  DateInviteCuteStyleExtra,
  DateInviteStyle,
  DateInviteStyleExtra,
  InviteLocationInput,
} from '../types'

const router = useRouter()
const { locationOptions, isLoadingOptions, isSaving, createInvite } = useDateInviteEditor()
const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

const formRef = ref<FormInstance>()
const cuteStepsEditorRef = ref<{ isValid: boolean } | null>(null)

interface FormState {
  title: string
  startDate: string
  endDate: string
  expiresInDays: number
  locations: InviteLocationInput[]
  style: DateInviteStyle
  cuteStyleExtra: DateInviteCuteStyleExtra
}

const formData = reactive<FormState>({
  title: '',
  startDate: '',
  endDate: '',
  expiresInDays: 7,
  locations: [],
  style: 'normal',
  cuteStyleExtra: structuredClone(DEFAULT_CUTE_STYLE_EXTRA),
})

const rules: FormRules = {
  title: [{ required: true, message: '請輸入任務標題', trigger: 'blur' }],
  startDate: [{ required: true, message: '請選擇開始日期', trigger: 'change' }],
  endDate: [{ required: true, message: '請選擇結束日期', trigger: 'change' }],
}

/** 可赴約區間不可早於今天：只是給邀約用的日期範圍，過去日期沒有意義 */
function disabledStartDate(date: Date): boolean {
  return formatDateLocal(date) < toTpeCalendarDateYmd(new Date().toISOString())
}

function disabledEndDate(date: Date): boolean {
  if (disabledStartDate(date)) return true
  if (!formData.startDate) return false
  return formatDateLocal(date) < formData.startDate
}

watch(
  () => formData.startDate,
  (startDate) => {
    if (startDate && formData.endDate && formData.endDate < startDate) {
      formData.endDate = startDate
    }
  },
)

const handleSubmit = async (): Promise<void> => {
  if (isSaving.value || !formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid || !formData.startDate || !formData.endDate || formData.locations.length === 0) {
      if (formData.locations.length === 0) {
        ElMessage.error('請至少勾選一個候選地點')
      }
      return
    }
    if (
      formData.style === 'cute' &&
      cuteStepsEditorRef.value &&
      !cuteStepsEditorRef.value.isValid
    ) {
      ElMessage.error('請完成可愛風格的對話步驟設定')
      return
    }

    const availableStartAt = encodeTpeDayBoundary(formData.startDate, 'start')
    const availableEndAt = encodeTpeDayBoundary(formData.endDate, 'end')
    const expiresAt = new Date(
      Date.now() + formData.expiresInDays * 24 * 60 * 60 * 1000,
    ).toISOString()
    const styleExtra: DateInviteStyleExtra | null =
      formData.style === 'cute' ? formData.cuteStyleExtra : null

    const created = await createInvite({
      title: formData.title,
      available_start_at: availableStartAt,
      available_end_at: availableEndAt,
      expires_at: expiresAt,
      locations: formData.locations,
      style: formData.style,
      style_extra: styleExtra,
    })
    if (created) {
      void router.push({ name: 'DateInviteDetail', params: { id: created.id } })
    }
  })
}
</script>

<template>
  <div class="space-y-6 pb-10 max-w-2xl mx-auto">
    <el-button link @click="router.push({ name: 'DateInviteHome' })">
      <el-icon class="mr-1"><i-ep-arrow-left /></el-icon>
      返回約會邀請列表
    </el-button>

    <BasePageHeader
      title="建立約會邀請"
      subtitle="設定候選地點與可赴約時間區間"
      icon="/images/date/date.png"
    />

    <el-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-position="top"
      class="app-custom-form"
    >
      <el-form-item label="任務標題" prop="title">
        <el-input v-model="formData.title" placeholder="例如：週末想約你" maxlength="200" />
      </el-form-item>

      <div data-test="invite-date-fields" class="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
        <el-form-item label="可赴約開始日期" prop="startDate">
          <el-date-picker
            v-model="formData.startDate"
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

      <el-form-item label="邀請連結有效天數">
        <el-input-number
          v-model="formData.expiresInDays"
          :min="1"
          :max="90"
          controls-position="right"
        />
        <p class="mt-1 text-xs text-gray-400">超過這天數後，訪客連結一律視為過期</p>
      </el-form-item>

      <el-form-item label="候選地點（勾選要給訪客選的地點）">
        <BaseLoading :active="isLoadingOptions" />
        <LocationMultiSelect v-model="formData.locations" :options="locationOptions" />
      </el-form-item>

      <el-form-item label="訪客端表單風格">
        <el-radio-group v-model="formData.style">
          <el-radio-button
            v-for="opt in DATE_INVITE_STYLE_OPTIONS"
            :key="opt.value"
            :value="opt.value"
          >
            {{ opt.label }}
          </el-radio-button>
        </el-radio-group>
        <p class="mt-1 text-xs text-gray-400">決定訪客打開邀請連結後看到的表單樣式與填寫流程</p>
      </el-form-item>

      <el-form-item v-if="formData.style === 'cute'" label="可愛風格對話步驟">
        <CuteStepsEditor ref="cuteStepsEditorRef" v-model="formData.cuteStyleExtra" />
      </el-form-item>

      <div class="flex justify-center gap-3">
        <el-button @click="router.back()">取消</el-button>
        <el-button type="primary" :loading="isSaving" @click="handleSubmit">建立任務</el-button>
      </div>
    </el-form>
  </div>
</template>
