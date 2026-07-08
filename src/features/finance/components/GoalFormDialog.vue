<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import type { CreateGoalData, GoalItem, UpdateGoalData } from '../types'
import { buildBookableAccountOptions } from '../utils/account-hierarchy'

const props = defineProps<{
  modelValue: boolean
  editData?: GoalItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'success'): void
}>()

const { createGoal, updateGoal } = useFinanceGoals({ fetchListOnMount: false })
const { list: accounts, bookableAccounts } = useFinanceAccounts({ fetchListOnMount: true })
const accountOptions = computed(() => buildBookableAccountOptions(accounts.value))

const formRef = ref<FormInstance>()
const isSubmitting = ref(false)
const isEditMode = computed(() => !!props.editData)

const defaultForm = (): CreateGoalData => ({
  name: '',
  target_amount: '0',
  linked_account_id: null,
  target_date: '',
  note: '',
})

const formData = reactive<CreateGoalData>(defaultForm())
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
}

const linkedAccount = computed(() =>
  bookableAccounts.value.find((a) => a.id === formData.linked_account_id),
)

const resetForm = () => {
  Object.assign(formData, defaultForm())
  editStatus.value = 'active'
}

watch(
  () => props.editData,
  (newVal) => {
    if (newVal) {
      formData.name = newVal.name
      formData.target_amount = newVal.target_amount
      formData.linked_account_id = newVal.linked_account_id ?? null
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
          linked_account_id: formData.linked_account_id ?? null,
          target_date: formData.target_date || null,
          note: formData.note,
          status: editStatus.value,
        }
        success = await updateGoal(props.editData.id, updateData)
      } else {
        success = await createGoal({
          ...formData,
          linked_account_id: formData.linked_account_id ?? undefined,
          target_date: formData.target_date || undefined,
        })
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

      <div class="grid grid-cols-2 gap-4">
        <el-form-item label="目標金額" prop="target_amount">
          <el-input v-model="formData.target_amount" placeholder="0">
            <template #prefix>$</template>
          </el-input>
        </el-form-item>

        <el-form-item label="目標日期（選填）">
          <el-date-picker
            v-model="formData.target_date"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="選擇日期"
            class="w-full!"
          />
        </el-form-item>
      </div>

      <!-- 綁定帳戶 -->
      <el-form-item label="綁定帳戶（選填）">
        <el-select
          v-model="formData.linked_account_id"
          placeholder="不綁定帳戶（手動標記模式）"
          class="w-full!"
          clearable
        >
          <el-option
            v-for="opt in accountOptions"
            :key="opt.id"
            :label="opt.label"
            :value="opt.id"
          />
        </el-select>

        <!-- 說明 -->
        <div
          class="mt-2 text-xs rounded-xl p-3"
          :class="
            formData.linked_account_id
              ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400'
              : 'bg-gray-50 dark:bg-zinc-700/40 text-gray-500 dark:text-zinc-400'
          "
        >
          <template v-if="formData.linked_account_id">
            <p class="font-semibold mb-0.5">🔗 綁定模式</p>
            <p>
              目標進度 =
              <strong>{{ linkedAccount?.name }}</strong>
              的帳戶餘額。只要對此帳戶做<strong>轉帳</strong>，進度就會自動更新。投資漲跌可用「調整」交易更新帳戶餘額。
            </p>
          </template>
          <template v-else>
            <p class="font-semibold mb-0.5">📌 手動標記模式</p>
            <p>
              新增交易時選擇「關聯儲蓄目標」，交易金額將累計計入目標進度。適合同一帳戶內的虛擬預留。
            </p>
          </template>
        </div>
      </el-form-item>

      <!-- 狀態（僅編輯模式） -->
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
