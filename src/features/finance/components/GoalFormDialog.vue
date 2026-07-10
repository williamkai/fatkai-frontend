<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import { financeGoalAPI } from '../api/goals'
import type { CreateGoalData, GoalItem, UpdateGoalData } from '../types'
import {
  buildBindableGoalAccountOptions,
  filterLeafAccounts,
  getOccupiedGoalAccountIds,
} from '../utils/account-hierarchy'

const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

const props = defineProps<{
  modelValue: boolean
  editData?: GoalItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'success'): void
}>()

const { createGoal, updateGoal } = useFinanceGoals({ fetchListOnMount: false })
const { list: accounts } = useFinanceAccounts({ fetchListOnMount: true })
const goalsForBinding = ref<GoalItem[]>([])
const isLoadingGoals = ref(false)

const occupiedAccountIds = computed(() =>
  getOccupiedGoalAccountIds(goalsForBinding.value, props.editData?.id),
)
const accountOptions = computed(() =>
  buildBindableGoalAccountOptions(accounts.value, occupiedAccountIds.value),
)
const hasBindableAccounts = computed(() => accountOptions.value.length > 0)

const loadGoalsForBinding = async (): Promise<void> => {
  isLoadingGoals.value = true
  try {
    const res = await financeGoalAPI.list()
    if (res.result) {
      goalsForBinding.value = res.data.items
    }
  } catch {
    goalsForBinding.value = []
  } finally {
    isLoadingGoals.value = false
  }
}

const formRef = ref<FormInstance>()
const isSubmitting = ref(false)
const isEditMode = computed(() => !!props.editData)

interface GoalFormState {
  name: string
  target_amount: string
  linked_account_id: number
  target_date: string
  note: string
}

const defaultForm = (): GoalFormState => ({
  name: '',
  target_amount: '0',
  linked_account_id: 0,
  target_date: '',
  note: '',
})

const formData = reactive<GoalFormState>(defaultForm())
const editStatus = ref<'active' | 'completed' | 'archived'>('active')

const rules: FormRules = {
  name: [{ required: true, message: '請輸入目標名稱', trigger: 'blur' }],
  target_amount: [
    { required: true, message: '請輸入目標金額', trigger: 'blur' },
    {
      validator: (_rule: unknown, value: string, callback: (e?: Error) => void) => {
        const num = Number(value)
        if (isNaN(num) || num <= 0) callback(new Error('目標金額須大於 0'))
        else callback()
      },
      trigger: 'blur',
    },
  ],
  linked_account_id: [
    { required: true, type: 'number', min: 1, message: '請選擇綁定帳戶', trigger: 'change' },
  ],
}

const linkedAccount = computed(() =>
  filterLeafAccounts(accounts.value).find((a) => a.id === formData.linked_account_id),
)

const resetForm = () => {
  Object.assign(formData, defaultForm())
  editStatus.value = 'active'
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      void loadGoalsForBinding()
    }
  },
)

watch(
  () => props.editData,
  (newVal) => {
    if (newVal) {
      formData.name = newVal.name
      formData.target_amount = newVal.target_amount
      formData.linked_account_id = newVal.linked_account_id
      formData.target_date = newVal.target_date ?? ''
      formData.note = newVal.note ?? ''
      editStatus.value = newVal.status
    } else {
      resetForm()
    }
  },
  { immediate: true },
)

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    isSubmitting.value = true
    try {
      let success = false
      if (isEditMode.value && props.editData?.id) {
        const updateData: UpdateGoalData = {
          name: formData.name,
          target_amount: formData.target_amount,
          linked_account_id: formData.linked_account_id,
          target_date: formData.target_date || null,
          note: formData.note,
          status: editStatus.value,
        }
        success = await updateGoal(props.editData.id, updateData)
      } else {
        const createData: CreateGoalData = {
          name: formData.name,
          target_amount: formData.target_amount,
          linked_account_id: formData.linked_account_id,
          target_date: formData.target_date || undefined,
          note: formData.note || undefined,
        }
        success = await createGoal(createData)
      }
      if (success) {
        emit('success')
        emit('update:modelValue', false)
      }
    } finally {
      isSubmitting.value = false
    }
  })
}

const handleClose = () => {
  if (!props.editData) resetForm()
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEditMode ? '編輯儲蓄目標' : '新增儲蓄目標'"
    :loading="isSubmitting"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    width="480px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top">
      <el-form-item label="目標名稱" prop="name">
        <el-input v-model="formData.name" placeholder="例如：緊急備用金" size="large" />
      </el-form-item>

      <el-form-item label="目標金額" prop="target_amount">
        <el-input v-model="formData.target_amount" placeholder="0">
          <template #prefix>$</template>
        </el-input>
      </el-form-item>

      <el-form-item label="目標日期（選填）">
        <div
          class="relative w-full h-10 bg-gray-50/50 dark:bg-zinc-900/30 rounded-xl border border-dashed border-gray-200 dark:border-zinc-700/50"
        >
          <div
            class="absolute inset-0.5 bg-white dark:bg-zinc-800 rounded-[10px] ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-2 gap-1.5 pointer-events-none"
          >
            <el-icon class="text-gray-400 shrink-0"><i-ep-calendar /></el-icon>
            <span
              class="text-xs font-bold text-gray-700 dark:text-gray-200 font-mono summary-date-picker-label"
              >{{ formData.target_date || '選擇日期' }}</span
            >
          </div>
          <el-date-picker
            :model-value="formData.target_date || undefined"
            type="date"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            :clearable="false"
            :editable="false"
            :placement="pickerPlacement"
            :teleported="true"
            :popper-options="pickerPopperOptions"
            class="summary-date-picker-trigger"
            @update:model-value="formData.target_date = String($event ?? '')"
          />
        </div>
      </el-form-item>

      <el-form-item label="綁定帳戶" prop="linked_account_id">
        <el-select
          v-model="formData.linked_account_id"
          placeholder="選擇葉子帳戶"
          class="w-full!"
          :loading="isLoadingGoals"
          :disabled="!hasBindableAccounts && !isLoadingGoals"
        >
          <el-option
            v-for="opt in accountOptions"
            :key="opt.id"
            :label="opt.label"
            :value="opt.id"
          />
        </el-select>

        <p
          v-if="!isLoadingGoals && !hasBindableAccounts"
          class="mt-2 text-xs text-amber-600 dark:text-amber-400"
        >
          目前沒有可綁定的葉子帳戶；請先封存該帳戶上未封存的目標，或新增葉子帳戶。
        </p>

        <div
          v-if="formData.linked_account_id"
          class="mt-2 text-xs rounded-xl p-3 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400"
        >
          <p class="font-semibold mb-0.5">🔗 帳戶餘額追蹤</p>
          <p>
            目標進度 =
            <strong>{{ linkedAccount?.name }}</strong>
            的帳戶餘額。對此帳戶記帳或轉帳後，進度會自動更新。
          </p>
        </div>
      </el-form-item>

      <el-form-item v-if="isEditMode" label="目標狀態">
        <el-select v-model="editStatus" class="w-full!">
          <el-option label="進行中" value="active" />
          <el-option label="已完成" value="completed" />
          <el-option label="已封存" value="archived" />
        </el-select>
      </el-form-item>

      <el-form-item label="備註（選填）">
        <el-input
          v-model="formData.note"
          type="textarea"
          :rows="2"
          placeholder="關於這個目標的說明..."
        />
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
