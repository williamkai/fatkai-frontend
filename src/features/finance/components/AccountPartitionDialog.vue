<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import type { AccountItem, AccountPartitionSubmitPayload } from '../types'
import { parseFinanceAmount } from '../utils/positiveAmountValidator'
import { FINANCE_AMOUNT_WITH_CENTS, formatFinanceCurrency } from '../utils/formatFinanceAmount'

const props = defineProps<{
  modelValue: boolean
  parentAccount: AccountItem | null
  loading?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: AccountPartitionSubmitPayload): void
}>()

const { maskAmount } = useFinancePrivacy()

const formRef = ref<FormInstance>()

interface PartitionForm {
  name: string
  allocateAmount: string
  note: string
}

const defaultForm = (): PartitionForm => ({
  name: '',
  allocateAmount: '',
  note: '',
})

const formData = reactive<PartitionForm>(defaultForm())

const parentBalance = computed(() =>
  props.parentAccount ? Number(props.parentAccount.current_balance) : 0,
)

const rules: FormRules = {
  name: [{ required: true, message: '請輸入子帳名稱', trigger: 'blur' }],
  allocateAmount: [
    {
      validator: (_rule: unknown, value: string, callback: (e?: Error) => void) => {
        if (!value || value.trim() === '') {
          callback()
          return
        }
        // 格式（最多 2 位小數、不含逗號／科學記號）與上限共用 parseFinanceAmount
        const num = parseFinanceAmount(value)
        if (num === null) {
          callback(new Error('撥款金額格式不正確（0 或正數，最多 2 位小數，不可超過上限）'))
          return
        }
        if (num > 0 && num > parentBalance.value) {
          callback(new Error('撥款金額不可超過父帳目前餘額'))
          return
        }
        callback()
      },
      trigger: 'blur',
    },
  ],
}

watch(
  () => props.parentAccount,
  () => {
    Object.assign(formData, defaultForm())
  },
)

const handleSubmit = async () => {
  if (props.loading || !formRef.value || !props.parentAccount) return
  await formRef.value.validate((valid) => {
    if (!valid) return
    const allocateRaw = formData.allocateAmount.trim()
    const allocateAmount = allocateRaw === '' ? undefined : allocateRaw
    emit('submit', {
      name: formData.name,
      note: formData.note || undefined,
      allocateAmount,
    })
  })
}

const dialogTitle = computed(() =>
  props.parentAccount ? `分割子帳（${props.parentAccount.name}）` : '分割子帳',
)
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="dialogTitle"
    :loading="loading"
    confirm-text="確認分割"
    width="480px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top">
      <div
        v-if="parentAccount"
        class="mb-4 rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/60 dark:bg-blue-900/10 px-4 py-3 text-xs text-blue-700 dark:text-blue-300"
      >
        父帳目前餘額
        {{
          parentAccount
            ? maskAmount(
                formatFinanceCurrency(
                  parentAccount.currency,
                  parentBalance,
                  FINANCE_AMOUNT_WITH_CENTS,
                ),
              )
            : ''
        }}。可選撥款（戶內轉帳），留空則只建空子帳。
      </div>

      <el-form-item label="子帳名稱" prop="name">
        <el-input v-model="formData.name" placeholder="例如：旅遊基金" size="large" />
      </el-form-item>

      <el-form-item label="從父帳撥款（選填）" prop="allocateAmount">
        <el-input v-model="formData.allocateAmount" placeholder="留空則不撥款">
          <template #prefix>$</template>
        </el-input>
      </el-form-item>

      <el-form-item label="備註（選填）">
        <el-input v-model="formData.note" placeholder="選填" />
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
