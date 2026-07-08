<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import {
  encodeLocalYmdAndTimeToApiIsoUtc,
  formatDateLocal,
  formatTimeLocal,
  formatUtcIsoToLocalHm,
  formatUtcIsoToLocalYmd,
} from '@/core/utils/date'
import type {
  AccountItem,
  CategoryItem,
  CreateTransactionData,
  TransactionItem,
  TransactionType,
} from '../types'
import { buildBookableAccountOptions, filterBookableAccounts } from '../utils/account-hierarchy'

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
const { amountHidden, toggleAmountHidden, maskAmount } = useFinancePrivacy()

const formRef = ref<FormInstance>()
const isSubmitting = ref(false)
const isEditMode = computed(() => !!props.editData)

const defaultForm = (): CreateTransactionData => ({
  account_id: 0,
  transaction_type: 'expense',
  amount: '0',
  transaction_at: `${formatDateLocal()}T${formatTimeLocal()}`,
  merchant: '',
  description: '',
  note: '',
  category_id: null,
  transfer_account_id: null,
  goal_id: null,
})

const formData = reactive<CreateTransactionData>(defaultForm())

/** 與 Element Plus 日期／時間選擇器同步：元件清空時為 undefined，對外仍維持合併字串 */
const transactionDateModel = computed({
  get: () => {
    const [datePart] = formData.transaction_at.split('T')
    return datePart || undefined
  },
  set: (v: string | undefined) => {
    const timePart = formData.transaction_at.split('T')[1] ?? formatTimeLocal()
    formData.transaction_at = v ? `${v}T${timePart}` : ''
  },
})

const transactionTimeModel = computed({
  get: () => {
    const timePart = formData.transaction_at.split('T')[1]
    return timePart || undefined
  },
  set: (v: string | undefined) => {
    const datePart = formData.transaction_at.split('T')[0] ?? formatDateLocal()
    formData.transaction_at = v ? `${datePart}T${v}` : ''
  },
})

// 帳戶只有一個葉子時，新增模式自動預選
const bookableAccounts = computed(() => filterBookableAccounts(props.accounts))
const accountOptions = computed(() => buildBookableAccountOptions(props.accounts))
const transferTargetOptions = computed(() =>
  buildBookableAccountOptions(props.accounts).filter((opt) => opt.id !== formData.account_id),
)

watch(
  () => bookableAccounts.value,
  (accounts) => {
    if (!isEditMode.value && accounts.length === 1 && formData.account_id === 0) {
      formData.account_id = accounts[0]!.id
    }
  },
  { immediate: true },
)

// 選中帳戶的詳細資訊（顯示餘額用）
const selectedAccount = computed(
  () => bookableAccounts.value.find((a) => a.id === formData.account_id) ?? null,
)

const selectedAccountBalance = computed(() => {
  if (!selectedAccount.value) return null
  const balance = Number(selectedAccount.value.current_balance).toLocaleString('zh-TW', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })
  return `${selectedAccount.value.currency} ${balance}`
})

const rules: FormRules = {
  account_id: [
    { required: true, type: 'number', min: 1, message: '請選擇帳戶', trigger: 'change' },
  ],
  amount: [
    { required: true, message: '請輸入金額', trigger: 'blur' },
    {
      validator: (_rule: unknown, value: string, callback: (e?: Error) => void) => {
        const num = Number(value)
        if (isNaN(num) || num <= 0) callback(new Error('金額須大於 0'))
        else callback()
      },
      trigger: 'blur',
    },
  ],
  transaction_at: [
    { required: true, message: '請選擇交易日與時間', trigger: 'change' },
    {
      validator: (_rule: unknown, value: string, callback: (e?: Error) => void) => {
        const [datePart, timePart] = value.split('T')
        if (!datePart || !timePart) callback(new Error('請選擇交易日與時間'))
        else callback()
      },
      trigger: 'change',
    },
  ],
  transaction_type: [{ required: true, message: '請選擇交易類型', trigger: 'change' }],
  category_id: [
    {
      validator: (_rule: unknown, value: number | null, callback: (e?: Error) => void) => {
        const type = formData.transaction_type
        if (type !== 'income' && type !== 'expense') {
          callback()
          return
        }
        if (value == null) callback(new Error('請選擇分類'))
        else callback()
      },
      trigger: 'change',
    },
  ],
}

const isTransfer = computed(() => formData.transaction_type === 'transfer')
const isAdjustment = computed(
  () =>
    formData.transaction_type === 'adjustment_add' ||
    formData.transaction_type === 'adjustment_sub',
)
const availableCategories = computed(() => {
  if (formData.transaction_type === 'income') return props.incomeCategories
  if (formData.transaction_type === 'expense') return props.expenseCategories
  return []
})

const transactionTypeOptions: { label: string; value: TransactionType; color: string }[] = [
  { label: '支出', value: 'expense', color: '#ef4444' },
  { label: '收入', value: 'income', color: '#10b981' },
  { label: '轉帳', value: 'transfer', color: '#3b82f6' },
  { label: '調整增加', value: 'adjustment_add', color: '#14b8a6' },
  { label: '調整減少', value: 'adjustment_sub', color: '#f97316' },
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
      formData.transaction_at = `${formatUtcIsoToLocalYmd(newVal.transaction_at)}T${formatUtcIsoToLocalHm(newVal.transaction_at)}`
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

watch(
  () => formData.transaction_type,
  () => {
    formData.category_id = null
    formData.transfer_account_id = null
  },
)

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    isSubmitting.value = true
    try {
      // el-date-picker 回傳本地時間字串（YYYY-MM-DDTHH:mm），提交前轉成 UTC ISO
      const [datePart, timePart] = formData.transaction_at.split('T') as [string, string]
      const transactionAtUtc = encodeLocalYmdAndTimeToApiIsoUtc(datePart, timePart)

      let success = false
      if (isEditMode.value && props.editData?.id) {
        success = await updateTransaction(props.editData.id, {
          amount: formData.amount,
          transaction_at: transactionAtUtc,
          merchant: formData.merchant,
          description: formData.description,
          note: formData.note,
          category_id: formData.category_id,
          goal_id: formData.goal_id,
        })
      } else {
        success = await createTransaction({ ...formData, transaction_at: transactionAtUtc })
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
            :class="
              formData.transaction_type !== opt.value &&
              'border-gray-200 dark:border-zinc-700 text-gray-400 dark:text-zinc-500'
            "
            :style="
              formData.transaction_type === opt.value
                ? `border-color: ${opt.color}; color: ${opt.color}; background: ${opt.color}18`
                : undefined
            "
            @click="formData.transaction_type = opt.value"
          >
            {{ opt.label }}
          </button>
        </div>
      </el-form-item>

      <div class="grid grid-cols-2 gap-4">
        <!-- 帳戶 -->
        <el-form-item
          label="帳戶"
          prop="account_id"
          :class="isTransfer ? 'col-span-1' : 'col-span-2'"
        >
          <el-select
            v-model="formData.account_id"
            placeholder="選擇帳戶"
            class="w-full!"
            :disabled="isEditMode"
          >
            <el-option
              v-for="opt in accountOptions"
              :key="opt.id"
              :label="opt.label"
              :value="opt.id"
            />
          </el-select>
          <!-- 選中帳戶的餘額提示 -->
          <div
            v-if="selectedAccountBalance"
            class="mt-1.5 flex items-center gap-1.5 text-xs text-gray-400 dark:text-zinc-500"
          >
            <span>當前餘額：</span>
            <span
              class="font-semibold"
              :class="
                amountHidden
                  ? 'text-gray-300 dark:text-zinc-600'
                  : 'text-gray-600 dark:text-zinc-300'
              "
            >
              {{ maskAmount(selectedAccountBalance) }}
            </span>
            <button
              type="button"
              class="ml-0.5 text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300 transition-colors"
              :title="amountHidden ? '顯示金額' : '隱藏金額'"
              @click="toggleAmountHidden"
            >
              <el-icon size="13">
                <i-ep-view v-if="amountHidden" />
                <i-ep-hide v-else />
              </el-icon>
            </button>
          </div>
        </el-form-item>

        <!-- 轉入帳戶（僅轉帳模式） -->
        <el-form-item v-if="isTransfer" label="轉入帳戶" prop="transfer_account_id">
          <el-select
            v-model="formData.transfer_account_id"
            placeholder="選擇轉入帳戶"
            class="w-full!"
            :disabled="isEditMode"
          >
            <el-option
              v-for="opt in transferTargetOptions"
              :key="opt.id"
              :label="opt.label"
              :value="opt.id"
            />
          </el-select>
        </el-form-item>
      </div>

      <!-- 金額：獨佔一列 -->
      <el-form-item label="金額" prop="amount">
        <el-input v-model="formData.amount" placeholder="0" size="large">
          <template #prefix>$</template>
        </el-input>
      </el-form-item>

      <!-- 交易日｜交易時間：並排一列 -->
      <div class="grid grid-cols-2 gap-4">
        <el-form-item label="交易日" prop="transaction_at">
          <el-date-picker
            v-model="transactionDateModel"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="選擇日期"
            class="w-full!"
          />
        </el-form-item>
        <el-form-item label="交易時間" prop="transaction_at">
          <el-time-picker
            v-model="transactionTimeModel"
            format="HH:mm"
            value-format="HH:mm"
            placeholder="選擇時間"
            class="w-full!"
          />
        </el-form-item>
      </div>

      <!-- 分類（收入/支出必填；轉帳/調整不顯示） -->
      <el-form-item v-if="!isTransfer && !isAdjustment" label="分類" prop="category_id">
        <el-select v-model="formData.category_id" placeholder="選擇分類" class="w-full!" clearable>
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
        <el-input v-model="formData.note" type="textarea" :rows="2" placeholder="其他備註..." />
      </el-form-item>
    </el-form>

    <template #footer>
      <span class="text-xs text-gray-400 dark:text-zinc-500">{{
        isEditMode ? '編輯模式' : '新增模式'
      }}</span>
    </template>
  </BaseFormDialog>
</template>
