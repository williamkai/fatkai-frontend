<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import {
  encodeTpeYmdAndTimeToApiIsoUtc,
  nowTpeHm,
  todayTpeYmd,
  formatUtcIsoToTpeHm,
  formatUtcIsoToTpeYmd,
} from '@/core/utils/date'
import type {
  AccountItem,
  CategoryItem,
  CreateTransactionData,
  TransactionItem,
  TransactionType,
  UpdateTransactionData,
} from '../types'
import {
  buildBookableAccountOptions,
  filterBookableAccounts,
  type AccountSelectOption,
} from '../utils/accountHierarchy'
import { TRANSACTION_TYPE_ACCENT_COLORS } from '../constants/transactionType'
import { FINANCE_AMOUNT_WITH_CENTS, formatFinanceCurrency } from '../utils/formatFinanceAmount'
import { createPositiveAmountValidator } from '../utils/positiveAmountValidator'
import { createRequiredIdValidator, REQUIRED_ID_EMPTY_VALUES } from '../utils/requiredIdValidator'
import { maxLengthRule } from '../utils/maxLengthRule'
import { FINANCE_MERCHANT_MAX_LENGTH, FINANCE_TRANSACTION_TEXT_MAX_LENGTH } from '../constants'

const props = defineProps<{
  modelValue: boolean
  editData?: TransactionItem | null
  accounts: AccountItem[]
  incomeCategories: CategoryItem[]
  expenseCategories: CategoryItem[]
  loading?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: CreateTransactionData | UpdateTransactionData, id?: number): void
}>()

const { amountHidden, toggleAmountHidden, maskAmount } = useFinancePrivacy()

const formRef = ref<FormInstance>()
const isEditMode = computed(() => !!props.editData)

const defaultForm = (): CreateTransactionData => ({
  account_id: 0,
  transaction_type: 'expense',
  amount: '0',
  transaction_at: `${todayTpeYmd()}T${nowTpeHm()}`,
  merchant: '',
  description: '',
  note: '',
  category_id: null,
  transfer_account_id: null,
})

const formData = reactive<CreateTransactionData>(defaultForm())

/** 與 Element Plus 日期／時間選擇器同步：元件清空時為 undefined，對外仍維持合併字串 */
const transactionDateModel = computed({
  get: () => {
    const [datePart] = formData.transaction_at.split('T')
    return datePart || undefined
  },
  set: (v: string | undefined) => {
    const timePart = formData.transaction_at.split('T')[1] ?? nowTpeHm()
    formData.transaction_at = v ? `${v}T${timePart}` : ''
  },
})

const transactionTimeModel = computed({
  get: () => {
    const timePart = formData.transaction_at.split('T')[1]
    return timePart || undefined
  },
  set: (v: string | undefined) => {
    const datePart = formData.transaction_at.split('T')[0] ?? todayTpeYmd()
    formData.transaction_at = v ? `${datePart}T${v}` : ''
  },
})

const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

// 帳戶只有一個葉子時，新增模式自動預選
const bookableAccounts = computed(() => filterBookableAccounts(props.accounts))
const accountOptions = computed<AccountSelectOption[]>(() => {
  const options = buildBookableAccountOptions(props.accounts)
  const editData = props.editData
  if (!editData || options.some((option) => option.id === editData.account_id)) {
    return options
  }
  return [
    ...options,
    {
      id: editData.account_id,
      label: `${editData.account.name} (${editData.account.currency})`,
      currency: editData.account.currency,
    },
  ]
})
const transferTargetOptions = computed<AccountSelectOption[]>(() => {
  const options = accountOptions.value.filter((option) => option.id !== formData.account_id)
  const editData = props.editData
  const editAccountId = editData?.transfer_account_id
  if (
    !editData ||
    !editData.transfer_account ||
    editAccountId == null ||
    options.some((option) => option.id === editAccountId)
  ) {
    return options
  }
  return [
    ...options,
    {
      id: editAccountId,
      label: `${editData.transfer_account.name} (${editData.transfer_account.currency})`,
      currency: editData.transfer_account.currency,
    },
  ]
})

watch(
  () => bookableAccounts.value,
  (accounts) => {
    const account = accounts[0]
    if (!isEditMode.value && accounts.length === 1 && account && formData.account_id === 0) {
      formData.account_id = account.id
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
  return formatFinanceCurrency(
    selectedAccount.value.currency,
    Number(selectedAccount.value.current_balance),
    FINANCE_AMOUNT_WITH_CENTS,
  )
})

const rules: FormRules = {
  merchant: [maxLengthRule('商家/對象', FINANCE_MERCHANT_MAX_LENGTH)],
  description: [maxLengthRule('描述', FINANCE_TRANSACTION_TEXT_MAX_LENGTH)],
  note: [maxLengthRule('備註', FINANCE_TRANSACTION_TEXT_MAX_LENGTH)],
  account_id: [{ validator: createRequiredIdValidator('請選擇帳戶'), trigger: 'change' }],
  amount: [
    { required: true, message: '請輸入金額', trigger: 'blur' },
    {
      validator: createPositiveAmountValidator('金額須大於 0'),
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
        // 分類已被刪除（id 不在目前選項）時同樣視為未選，避免送出後由後端拒絕或變成無分類
        const exists =
          value != null && availableCategories.value.some((category) => category.id === value)
        if (!exists) callback(new Error('請選擇分類'))
        else callback()
      },
      trigger: 'change',
    },
  ],
  transfer_account_id: [
    {
      validator: (_rule: unknown, value: number | null, callback: (e?: Error) => void) => {
        if (!isTransfer.value) {
          callback()
          return
        }
        if (value == null || value === formData.account_id) {
          callback(new Error('請選擇不同的轉入帳戶'))
          return
        }
        callback()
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
  { label: '支出', value: 'expense', color: TRANSACTION_TYPE_ACCENT_COLORS.expense },
  { label: '收入', value: 'income', color: TRANSACTION_TYPE_ACCENT_COLORS.income },
  { label: '轉帳', value: 'transfer', color: TRANSACTION_TYPE_ACCENT_COLORS.transfer },
  {
    label: '調整增加',
    value: 'adjustment_add',
    color: TRANSACTION_TYPE_ACCENT_COLORS.adjustment_add,
  },
  {
    label: '調整減少',
    value: 'adjustment_sub',
    color: TRANSACTION_TYPE_ACCENT_COLORS.adjustment_sub,
  },
]

const showOptional = ref(false)

const hasOptionalFields = (item: {
  merchant?: string | null
  description?: string | null
  note?: string | null
}): boolean => Boolean(item.merchant || item.description || item.note)

const resetForm = () => {
  Object.assign(formData, defaultForm())
  const accounts = bookableAccounts.value
  const account = accounts[0]
  if (accounts.length === 1 && account) {
    formData.account_id = account.id
  }
  showOptional.value = false
}

/** 編輯表單只到分鐘精度；後端時間可能含秒（例如帳戶分割／關帳建立的轉帳） */
function toLocalDateTimeInput(utcIso: string): string {
  return `${formatUtcIsoToTpeYmd(utcIso)}T${formatUtcIsoToTpeHm(utcIso)}`
}

function populateFromEditData(newVal: typeof props.editData): void {
  if (newVal) {
    formData.account_id = newVal.account_id
    formData.transaction_type = newVal.transaction_type
    formData.amount = String(newVal.amount)
    formData.transaction_at = toLocalDateTimeInput(newVal.transaction_at)
    formData.merchant = newVal.merchant ?? ''
    formData.description = newVal.description ?? ''
    formData.note = newVal.note ?? ''
    formData.category_id = newVal.category_id
    formData.transfer_account_id = newVal.transfer_account_id
    showOptional.value = hasOptionalFields(newVal)
  } else {
    resetForm()
  }
}

watch(() => props.editData, populateFromEditData, { immediate: true })

// 每次從關閉轉為開啟都依目前 editData 重建表單：列表沒換物件時（重開同一筆）editData watcher 不會觸發，
// 上次取消的未送出修改會殘留
watch(
  () => props.modelValue,
  (open) => {
    if (open) populateFromEditData(props.editData)
  },
)

const selectTransactionType = (type: TransactionType): void => {
  // 交易類型建立後不可修改（後端 update_transaction 不接受 transaction_type），編輯時一律鎖住
  if (isEditMode.value || formData.transaction_type === type) return
  formData.transaction_type = type
  formData.category_id = null
  formData.transfer_account_id = null
}

const handleSubmit = async () => {
  if (props.loading || !formRef.value) return
  await formRef.value.validate((valid) => {
    if (!valid) return
    // el-date-picker 回傳本地時間字串（YYYY-MM-DDTHH:mm），提交前轉成 UTC ISO
    const [datePart, timePart] = formData.transaction_at.split('T') as [string, string]
    const transactionAtUtc = encodeTpeYmdAndTimeToApiIsoUtc(datePart, timePart)

    if (isEditMode.value && props.editData?.id) {
      const updatePayload: UpdateTransactionData = {
        amount: String(formData.amount).trim(),
        merchant: formData.merchant,
        description: formData.description,
        note: formData.note,
      }
      // 時間欄位沒改就不送，避免把原本含秒的時間截斷成整分鐘
      if (formData.transaction_at !== toLocalDateTimeInput(props.editData.transaction_at)) {
        updatePayload.transaction_at = transactionAtUtc
      }
      if (formData.category_id != null) {
        updatePayload.category_id = formData.category_id
      }
      emit('submit', updatePayload, props.editData.id)
    } else {
      emit('submit', {
        ...formData,
        amount: String(formData.amount).trim(),
        transaction_at: transactionAtUtc,
      })
    }
  })
}

const handleClose = () => {
  if (!props.editData) resetForm()
  else showOptional.value = hasOptionalFields(props.editData)
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEditMode ? '編輯交易' : '新增交易'"
    :loading="loading"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    width="580px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleClose"
  >
    <el-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      :disabled="loading"
      label-position="top"
    >
      <!-- 交易類型 -->
      <el-form-item label="交易類型" prop="transaction_type">
        <div class="flex gap-2 w-full flex-wrap">
          <button
            v-for="opt in transactionTypeOptions"
            :key="opt.value"
            type="button"
            :disabled="isEditMode"
            class="flex-1 min-w-20 px-3 py-2 rounded-xl border-2 text-sm font-semibold transition-all duration-200 disabled:cursor-not-allowed"
            :class="
              formData.transaction_type !== opt.value &&
              'border-gray-200 dark:border-zinc-700 text-gray-400 dark:text-zinc-500'
            "
            :style="
              formData.transaction_type === opt.value
                ? `border-color: ${opt.color}; color: ${opt.color}; background: ${opt.color}18`
                : undefined
            "
            @click="selectTransactionType(opt.value)"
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
          required
          :class="isTransfer ? 'col-span-1' : 'col-span-2'"
        >
          <el-select
            v-model="formData.account_id"
            placeholder="選擇帳戶"
            class="w-full!"
            :disabled="isEditMode"
            :empty-values="REQUIRED_ID_EMPTY_VALUES"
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
              :aria-label="amountHidden ? '顯示帳戶餘額' : '隱藏帳戶餘額'"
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
        <el-form-item v-if="isTransfer" label="轉入帳戶" prop="transfer_account_id" required>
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

      <!-- 交易日時：對齊篩選列隱形觸發器 -->
      <el-form-item label="交易日時" prop="transaction_at">
        <div
          class="w-full max-w-md bg-gray-50/50 dark:bg-zinc-900/30 rounded-[20px] p-1.5 border border-dashed border-gray-200 dark:border-zinc-700/50"
        >
          <div class="flex items-center gap-2 p-1 min-w-0">
            <div class="relative flex-1 min-w-0 group h-10">
              <div
                aria-hidden="true"
                class="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-2 gap-1.5 pointer-events-none"
              >
                <el-icon class="text-gray-400 shrink-0"><i-ep-calendar /></el-icon>
                <span
                  class="text-xs font-bold text-gray-700 dark:text-gray-200 font-mono summary-date-picker-label"
                  >{{ transactionDateModel || '選擇日期' }}</span
                >
              </div>
              <el-date-picker
                aria-label="交易日期"
                :model-value="transactionDateModel"
                type="date"
                format="YYYY-MM-DD"
                value-format="YYYY-MM-DD"
                :clearable="false"
                :editable="false"
                :placement="pickerPlacement"
                :teleported="true"
                :popper-options="pickerPopperOptions"
                class="summary-date-picker-trigger"
                @update:model-value="transactionDateModel = String($event ?? '') || undefined"
              />
            </div>

            <div class="text-gray-300 dark:text-zinc-600 font-bold shrink-0">·</div>

            <div class="relative flex-1 min-w-0 group h-10">
              <div
                aria-hidden="true"
                class="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-2 gap-1.5 pointer-events-none"
              >
                <el-icon class="text-gray-400 shrink-0"><i-ep-clock /></el-icon>
                <span
                  class="text-xs font-bold text-gray-700 dark:text-gray-200 font-mono summary-date-picker-label"
                  >{{ transactionTimeModel || '選擇時間' }}</span
                >
              </div>
              <el-time-picker
                aria-label="交易時間"
                :model-value="transactionTimeModel"
                format="HH:mm"
                value-format="HH:mm"
                :clearable="false"
                :editable="false"
                :placement="pickerPlacement"
                :teleported="true"
                :popper-options="pickerPopperOptions"
                class="summary-date-picker-trigger"
                @update:model-value="transactionTimeModel = String($event ?? '') || undefined"
              />
            </div>
          </div>
        </div>
      </el-form-item>

      <!-- 分類（收入/支出必填；轉帳/調整不顯示） -->
      <el-form-item v-if="!isTransfer && !isAdjustment" label="分類" prop="category_id" required>
        <el-select v-model="formData.category_id" placeholder="選擇分類" class="w-full!" clearable>
          <el-option
            v-for="cat in availableCategories"
            :key="cat.id"
            :label="`${cat.icon ? cat.icon + ' ' : ''}${cat.name}`"
            :value="cat.id"
          />
        </el-select>
      </el-form-item>

      <!-- 選填資訊（對齊食物庫展開模式） -->
      <div class="mt-1">
        <button
          type="button"
          :aria-expanded="showOptional"
          aria-controls="finance-transaction-optional-fields"
          class="flex items-center gap-1 text-sm text-gray-500 font-bold hover:text-indigo-600 dark:hover:text-indigo-400 transition mb-3"
          @click="showOptional = !showOptional"
        >
          <el-icon :class="{ 'rotate-180': showOptional }" class="transition-transform">
            <i-ep-arrow-down />
          </el-icon>
          {{ showOptional ? '收起選填資訊' : '展開選填資訊（商家、描述、備註）' }}
        </button>

        <div
          id="finance-transaction-optional-fields"
          v-show="showOptional"
          class="p-4 rounded-xl border border-gray-100 dark:border-zinc-700 bg-white dark:bg-zinc-800 space-y-1"
        >
          <div class="grid grid-cols-2 gap-3 min-w-0">
            <el-form-item label="商家/對象（選填）" prop="merchant" class="min-w-0!">
              <el-input v-model="formData.merchant" placeholder="例如：全聯" />
            </el-form-item>
            <el-form-item label="描述（選填）" prop="description" class="min-w-0!">
              <el-input v-model="formData.description" placeholder="例如：早餐" />
            </el-form-item>
          </div>
          <el-form-item label="備註（選填）" prop="note">
            <el-input v-model="formData.note" type="textarea" :rows="2" placeholder="其他備註..." />
          </el-form-item>
        </div>
      </div>
    </el-form>

    <template #footer>
      <span class="text-xs text-gray-400 dark:text-zinc-500">{{
        isEditMode ? '編輯模式' : '新增模式'
      }}</span>
    </template>
  </BaseFormDialog>
</template>
