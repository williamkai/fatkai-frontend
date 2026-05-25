<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import type { AccountItem, CategoryItem, CreateTransactionData, TransactionItem, TransactionType } from '../types'

const props = defineProps<{
  modelValue: boolean
  editData?: TransactionItem | null
  accounts: AccountItem[]
  incomeCategories: CategoryItem[]
  expenseCategories: CategoryItem[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'success'): void
}>()

const { createTransaction, updateTransaction } = useFinanceTransactions({ fetchListOnMount: false })

const formRef = ref<FormInstance>()
const isSubmitting = ref(false)
const isEditMode = computed(() => !!props.editData)

const defaultForm = (): CreateTransactionData => ({
  account_id: 0,
  transaction_type: 'expense',
  amount: '0',
  transaction_at: new Date().toISOString().slice(0, 16),
  merchant: '',
  description: '',
  note: '',
  category_id: null,
  transfer_account_id: null,
  goal_id: null,
})

const formData = reactive<CreateTransactionData>(defaultForm())

const rules: FormRules = {
  account_id: [{ required: true, type: 'number', min: 1, message: '請選擇帳戶', trigger: 'change' }],
  amount: [{ required: true, message: '請輸入金額', trigger: 'blur' }],
  transaction_at: [{ required: true, message: '請選擇日期', trigger: 'change' }],
  transaction_type: [{ required: true, message: '請選擇交易類型', trigger: 'change' }],
}

const isTransfer = computed(() => formData.transaction_type === 'transfer')
const isAdjustment = computed(() => formData.transaction_type === 'adjustment')
const availableCategories = computed(() => {
  if (formData.transaction_type === 'income') return props.incomeCategories
  if (formData.transaction_type === 'expense') return props.expenseCategories
  return []
})

const transactionTypeOptions: { label: string; value: TransactionType; color: string }[] = [
  { label: '支出', value: 'expense', color: '#ef4444' },
  { label: '收入', value: 'income', color: '#10b981' },
  { label: '轉帳', value: 'transfer', color: '#3b82f6' },
  { label: '調整', value: 'adjustment', color: '#9ca3af' },
]

const resetForm = () => {
  Object.assign(formData, defaultForm())
}

watch(
  () => props.editData,
  (newVal) => {
    if (newVal) {
      formData.account_id = newVal.account_id
      formData.transaction_type = newVal.transaction_type
      formData.amount = newVal.amount
      formData.transaction_at = newVal.transaction_at.slice(0, 16)
      formData.merchant = newVal.merchant ?? ''
      formData.description = newVal.description ?? ''
      formData.note = newVal.note ?? ''
      formData.category_id = newVal.category_id
      formData.transfer_account_id = newVal.transfer_account_id
      formData.goal_id = newVal.goal_id
    } else {
      resetForm()
    }
  },
  { immediate: true },
)

watch(() => formData.transaction_type, () => {
  formData.category_id = null
  formData.transfer_account_id = null
})

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    isSubmitting.value = true
    try {
      let success = false
      if (isEditMode.value && props.editData?.id) {
        success = await updateTransaction(props.editData.id, {
          amount: formData.amount,
          transaction_at: formData.transaction_at,
          merchant: formData.merchant,
          description: formData.description,
          note: formData.note,
          category_id: formData.category_id,
          goal_id: formData.goal_id,
        })
      } else {
        success = await createTransaction(formData)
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
    :title="isEditMode ? '編輯交易' : '新增交易'"
    :loading="isSubmitting"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    width="580px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top">
      <!-- 交易類型 -->
      <el-form-item label="交易類型" prop="transaction_type">
        <div class="flex gap-2 w-full flex-wrap">
          <button
            v-for="opt in transactionTypeOptions"
            :key="opt.value"
            type="button"
            class="flex-1 min-w-20 px-3 py-2 rounded-xl border-2 text-sm font-semibold transition-all duration-200"
            :class="formData.transaction_type !== opt.value && 'border-gray-200 dark:border-zinc-700 text-gray-400 dark:text-zinc-500'"
            :style="formData.transaction_type === opt.value
              ? `border-color: ${opt.color}; color: ${opt.color}; background: ${opt.color}18`
              : undefined"
            @click="formData.transaction_type = opt.value"
          >
            {{ opt.label }}
          </button>
        </div>
      </el-form-item>

      <div class="grid grid-cols-2 gap-4">
        <!-- 帳戶 -->
        <el-form-item label="帳戶" prop="account_id" :class="isTransfer ? 'col-span-1' : 'col-span-2'">
          <el-select v-model="formData.account_id" placeholder="選擇帳戶" class="w-full!" :disabled="isEditMode">
            <el-option
              v-for="acc in accounts"
              :key="acc.id"
              :label="`${acc.name} (${acc.currency})`"
              :value="acc.id"
            />
          </el-select>
        </el-form-item>

        <!-- 轉入帳戶（僅轉帳模式） -->
        <el-form-item v-if="isTransfer" label="轉入帳戶" prop="transfer_account_id">
          <el-select v-model="formData.transfer_account_id" placeholder="選擇轉入帳戶" class="w-full!" :disabled="isEditMode">
            <el-option
              v-for="acc in accounts.filter(a => a.id !== formData.account_id)"
              :key="acc.id"
              :label="`${acc.name} (${acc.currency})`"
              :value="acc.id"
            />
          </el-select>
        </el-form-item>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <!-- 金額 -->
        <el-form-item label="金額" prop="amount">
          <el-input
            v-model="formData.amount"
            placeholder="0"
            size="large"
          >
            <template #prefix>$</template>
          </el-input>
        </el-form-item>

        <!-- 日期時間 -->
        <el-form-item label="交易時間" prop="transaction_at">
          <el-date-picker
            v-model="formData.transaction_at"
            type="datetime"
            value-format="YYYY-MM-DDTHH:mm"
            placeholder="選擇日期與時間"
            class="w-full!"
          />
        </el-form-item>
      </div>

      <!-- 分類（非轉帳/調整模式顯示） -->
      <el-form-item v-if="!isTransfer && !isAdjustment" label="分類（選填）">
        <el-select
          v-model="formData.category_id"
          placeholder="選擇分類"
          class="w-full!"
          clearable
        >
          <el-option
            v-for="cat in availableCategories"
            :key="cat.id"
            :label="`${cat.icon ? cat.icon + ' ' : ''}${cat.name}`"
            :value="cat.id"
          />
        </el-select>
      </el-form-item>

      <!-- 商家/描述 -->
      <div class="grid grid-cols-2 gap-4">
        <el-form-item label="商家/對象（選填）">
          <el-input v-model="formData.merchant" placeholder="例如：全聯" />
        </el-form-item>
        <el-form-item label="描述（選填）">
          <el-input v-model="formData.description" placeholder="例如：早餐" />
        </el-form-item>
      </div>

      <!-- 備註 -->
      <el-form-item label="備註（選填）">
        <el-input
          v-model="formData.note"
          type="textarea"
          :rows="2"
          placeholder="其他備註..."
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <span class="text-xs text-gray-400 dark:text-zinc-500">{{ isEditMode ? '編輯模式' : '新增模式' }}</span>
    </template>
  </BaseFormDialog>
</template>
