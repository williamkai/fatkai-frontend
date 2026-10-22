<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import { ACCOUNT_TYPE_OPTIONS } from '../constants/accountType'
import { createAmountFormatValidator } from '../utils/positiveAmountValidator'
import { maxLengthRule } from '../utils/maxLengthRule'
import { FINANCE_NAME_MAX_LENGTH, FINANCE_NOTE_MAX_LENGTH } from '../constants'
import type {
  AccountItem,
  CreateAccountData,
  CreditCardSettingsCreate,
  UpdateAccountData,
} from '../types'

const props = defineProps<{
  modelValue: boolean
  editData?: AccountItem | null
  loading?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: CreateAccountData | UpdateAccountData, id?: number): void
}>()

const formRef = ref<FormInstance>()
const isEditMode = computed(() => !!props.editData)

const emptyCreditCardSettings = (): CreditCardSettingsCreate => ({
  credit_limit: null,
  billing_day: null,
  payment_due_day: null,
  default_payment_account_id: null,
})

/** 既有信用卡帳戶編輯時，把後端回傳的 settings 轉為表單可寫入的形狀（credit_limit number → string） */
const toEditableCreditCardSettings = (
  settings: AccountItem['credit_card_settings'],
): CreditCardSettingsCreate => ({
  credit_limit: settings?.credit_limit != null ? String(settings.credit_limit) : null,
  billing_day: settings?.billing_day ?? null,
  payment_due_day: settings?.payment_due_day ?? null,
  default_payment_account_id: settings?.default_payment_account_id ?? null,
})

/**
 * 編輯時只送「有提供的欄位」：預設繳款帳戶目前沒有對應的表單欄位，沒被修改就不送。
 * 後端 PATCH 對 credit_card_settings 只更新有提供的欄位、明確 null 才清除，
 * 所以漏送不會動到伺服器上（可能由其他裝置或 API 設定）的 default_payment_account_id（L-082）。
 */
const toEditSettingsPayload = (
  current: CreditCardSettingsCreate,
  originalDefaultPaymentAccountId: number | null,
): CreditCardSettingsCreate => {
  const payload: CreditCardSettingsCreate = {
    credit_limit: current.credit_limit,
    billing_day: current.billing_day,
    payment_due_day: current.payment_due_day,
  }
  const currentDefault = current.default_payment_account_id ?? null
  if (currentDefault !== originalDefaultPaymentAccountId) {
    payload.default_payment_account_id = currentDefault
  }
  return payload
}

/** 非信用卡不預建 settings，避免整包 spread 誤送後端 */
const defaultForm = (): CreateAccountData => ({
  name: '',
  account_type: 'bank',
  account_nature: 'asset',
  currency: 'TWD',
  initial_balance: '0',
  note: '',
  parent_id: null,
})

const formData = reactive<CreateAccountData>(defaultForm())

const rules: FormRules = {
  name: [
    { required: true, whitespace: true, message: '請輸入帳戶名稱', trigger: 'blur' },
    maxLengthRule('帳戶名稱', FINANCE_NAME_MAX_LENGTH),
  ],
  note: [maxLengthRule('備註', FINANCE_NOTE_MAX_LENGTH)],
  account_type: [{ required: true, message: '請選擇帳戶類型', trigger: 'change' }],
  currency: [{ required: true, message: '請輸入幣別', trigger: 'blur' }],
  initial_balance: [
    {
      validator: createAmountFormatValidator('請輸入有效金額（最多 2 位小數，不可含逗號）', {
        allowNegative: false,
      }),
      trigger: 'blur',
    },
  ],
  'credit_card_settings.credit_limit': [
    {
      validator: createAmountFormatValidator('請輸入有效金額（最多 2 位小數，不可含逗號）', {
        allowEmpty: true,
      }),
      trigger: 'blur',
    },
  ],
}

const accountTypeOptions = ACCOUNT_TYPE_OPTIONS

const isCreditCard = computed(() => formData.account_type === 'credit_card')
const isLiability = computed(
  () => formData.account_type === 'credit_card' || formData.account_type === 'loan',
)

watch(
  () => formData.account_type,
  (type) => {
    formData.account_nature = type === 'credit_card' || type === 'loan' ? 'liability' : 'asset'
    if (type === 'credit_card') {
      if (!formData.credit_card_settings) {
        formData.credit_card_settings = emptyCreditCardSettings()
      }
    } else {
      formData.credit_card_settings = undefined
    }
  },
)

const resetForm = () => {
  Object.assign(formData, defaultForm())
  formData.credit_card_settings = undefined
}

watch(
  () => props.editData,
  (editVal) => {
    if (editVal) {
      formData.name = editVal.name
      formData.account_type = editVal.account_type
      formData.account_nature = editVal.account_nature
      formData.currency = editVal.currency
      formData.initial_balance = String(editVal.initial_balance)
      formData.note = editVal.note ?? ''
      formData.parent_id = editVal.parent_id
      formData.credit_card_settings =
        editVal.account_type === 'credit_card'
          ? toEditableCreditCardSettings(editVal.credit_card_settings)
          : undefined
    } else {
      resetForm()
    }
  },
  { immediate: true },
)

const handleSubmit = async () => {
  if (props.loading || !formRef.value) return
  await formRef.value.validate((valid) => {
    if (!valid) return
    if (isEditMode.value && props.editData?.id) {
      const data: UpdateAccountData = {
        name: formData.name.trim(),
        note: formData.note,
      }
      if (formData.account_type === 'credit_card' && formData.credit_card_settings) {
        data.credit_card_settings = toEditSettingsPayload(
          formData.credit_card_settings,
          props.editData.credit_card_settings?.default_payment_account_id ?? null,
        )
      }
      emit('submit', data, props.editData.id)
    } else {
      const payload: CreateAccountData = {
        name: formData.name.trim(),
        account_type: formData.account_type,
        account_nature: formData.account_nature,
        currency: formData.currency,
        initial_balance: formData.initial_balance,
        note: formData.note,
        parent_id: formData.parent_id,
      }
      if (formData.account_type === 'credit_card' && formData.credit_card_settings) {
        payload.credit_card_settings = formData.credit_card_settings
      }
      emit('submit', payload)
    }
  })
}

const handleClose = () => {
  if (!props.editData) resetForm()
}

const dialogTitle = computed(() => (isEditMode.value ? '編輯帳戶' : '新增帳戶'))
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="dialogTitle"
    :loading="loading"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    width="520px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top">
      <!-- 帳戶類型（新增頂層帳戶時才能選） -->
      <el-form-item v-if="!isEditMode" label="帳戶類型" prop="account_type">
        <div class="grid grid-cols-4 gap-2 w-full">
          <button
            v-for="opt in accountTypeOptions"
            :key="opt.value"
            type="button"
            :disabled="isEditMode"
            class="flex flex-col items-center gap-1 py-2 px-1 rounded-xl border-2 text-xs font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            :class="
              formData.account_type === opt.value
                ? 'border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400'
                : 'border-gray-200 dark:border-zinc-700 text-gray-500 dark:text-gray-400 hover:border-green-300'
            "
            @click="formData.account_type = opt.value"
          >
            <span class="text-lg">{{ opt.icon }}</span>
            <span>{{ opt.label }}</span>
          </button>
        </div>
      </el-form-item>

      <div class="grid grid-cols-2 gap-4">
        <el-form-item label="帳戶名稱" prop="name" class="col-span-2">
          <el-input v-model="formData.name" placeholder="例如：玉山銀行" size="large" />
        </el-form-item>

        <el-form-item label="幣別" prop="currency">
          <el-input model-value="TWD" disabled />
        </el-form-item>

        <el-form-item :label="isLiability ? '期初欠款' : '初始餘額'" prop="initial_balance">
          <el-input v-model="formData.initial_balance" placeholder="0" :disabled="isEditMode">
            <template #prefix>$</template>
          </el-input>
          <p
            v-if="isLiability && !isEditMode"
            class="text-xs text-gray-400 dark:text-zinc-500 mt-1"
          >
            負債帳戶請填目前欠款金額（正數）；之後刷卡會增加、繳款會減少
          </p>
        </el-form-item>
      </div>

      <el-form-item v-if="isLiability" label="帳戶性質">
        <el-tag type="danger" effect="light">負債帳戶</el-tag>
        <span class="text-xs text-gray-400 dark:text-zinc-500 ml-2">信用卡/貸款歸類為負債</span>
      </el-form-item>

      <!-- 信用卡設定：credit_card 帳戶皆顯示（新增與編輯皆可調整，供使用者自行記錄實際卡片資訊） -->
      <div
        v-if="isCreditCard && formData.credit_card_settings"
        class="p-4 bg-orange-50/50 dark:bg-orange-900/10 rounded-xl border border-orange-100 dark:border-orange-900/30 mb-4"
      >
        <h4 class="text-xs font-bold text-orange-500 uppercase tracking-wider mb-3">
          信用卡設定（選填）
        </h4>
        <p class="text-xs text-gray-500 dark:text-zinc-400 mb-3">
          信用額度僅供參考，可用額度 = 信用額度 − 欠款；欠款由交易自動累計
        </p>
        <div class="grid grid-cols-3 gap-3">
          <el-form-item label="信用額度" prop="credit_card_settings.credit_limit">
            <el-input v-model="formData.credit_card_settings.credit_limit" placeholder="0">
              <template #prefix>$</template>
            </el-input>
          </el-form-item>
          <el-form-item label="結帳日">
            <el-input-number
              v-model="formData.credit_card_settings.billing_day"
              :min="1"
              :max="31"
              :controls="false"
              class="w-full!"
              placeholder="1~31"
            />
          </el-form-item>
          <el-form-item label="繳費截止日">
            <el-input-number
              v-model="formData.credit_card_settings.payment_due_day"
              :min="1"
              :max="31"
              :controls="false"
              class="w-full!"
              placeholder="1~31"
            />
          </el-form-item>
        </div>
      </div>

      <el-form-item label="備註（選填）" prop="note">
        <el-input v-model="formData.note" placeholder="例如：日常消費用帳戶" />
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
