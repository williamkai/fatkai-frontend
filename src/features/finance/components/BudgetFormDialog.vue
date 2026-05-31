<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import type { BudgetItem, BudgetItemCreate, CreateBudgetData, UpdateBudgetData } from '../types'

const props = defineProps<{
  modelValue: boolean
  editData?: BudgetItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'success'): void
}>()

const { createBudget, updateBudget } = useFinanceBudgets({ fetchListOnMount: false })
const { expenseCategories } = useFinanceCategories()

const formRef = ref<FormInstance>()
const isSubmitting = ref(false)
const isEditMode = computed(() => !!props.editData)

const defaultForm = (): CreateBudgetData => ({
  name: '',
  period_type: 'monthly',
  billing_start_day: 1,
  total_limit_amount: '',
  is_active: true,
  items: [],
})

const formData = reactive<CreateBudgetData>(defaultForm())

// 編輯分類明細的臨時清單（每行含 category_id + limit_amount）
const itemRows = ref<{ category_id: number | null; limit_amount: string }[]>([])

const addItemRow = () => {
  itemRows.value.push({ category_id: null, limit_amount: '' })
}

const removeItemRow = (index: number) => {
  itemRows.value.splice(index, 1)
}

// 已被選過的 category_id（防重複）
const usedCategoryIds = computed(() => new Set(itemRows.value.map((r) => r.category_id).filter(Boolean)))

const rules: FormRules = {
  name: [{ required: true, message: '請輸入預算名稱', trigger: 'blur' }],
  period_type: [{ required: true, message: '請選擇週期類型', trigger: 'change' }],
  total_limit_amount: [
    {
      validator: (_rule: unknown, value: string, callback: (e?: Error) => void) => {
        if (value === '' || value === undefined) return callback()
        const num = Number(value)
        if (isNaN(num) || num <= 0) callback(new Error('總限額須大於 0'))
        else callback()
      },
      trigger: 'blur',
    },
  ],
}

const resetForm = () => {
  Object.assign(formData, defaultForm())
  itemRows.value = []
}

watch(
  () => props.editData,
  (newVal) => {
    if (newVal) {
      formData.name = newVal.name
      formData.period_type = newVal.period_type
      formData.billing_start_day = newVal.billing_start_day
      formData.total_limit_amount = newVal.total_limit_amount ?? ''
      formData.is_active = newVal.is_active
      itemRows.value = (newVal.items ?? []).map((it) => ({
        category_id: it.category_id,
        limit_amount: it.limit_amount ?? '',
      }))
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

    // 驗證 items：有 category 則 limit_amount 必填且須為正數
    const hasInvalidRow = itemRows.value.some(
      (r) => r.category_id && (!r.limit_amount || isNaN(Number(r.limit_amount)) || Number(r.limit_amount) <= 0),
    )
    if (hasInvalidRow) {
      ElMessage.warning('每個分類預算項目都必須填入有效的正數金額')
      return
    }

    const validItems: BudgetItemCreate[] = itemRows.value
      .filter((r) => r.category_id && r.limit_amount)
      .map((r) => ({ category_id: r.category_id!, limit_amount: r.limit_amount }))

    isSubmitting.value = true
    try {
      let success = false
      if (isEditMode.value && props.editData?.id) {
        const updateData: UpdateBudgetData = {
          name: formData.name,
          billing_start_day: formData.billing_start_day,
          total_limit_amount: formData.total_limit_amount || undefined,
          is_active: formData.is_active,
          items: validItems,
        }
        success = await updateBudget(props.editData.id, updateData)
      } else {
        success = await createBudget({
          ...formData,
          total_limit_amount: formData.total_limit_amount || undefined,
          items: validItems,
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
    :title="isEditMode ? '編輯預算' : '新增預算'"
    :loading="isSubmitting"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    width="540px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top">
      <el-form-item label="預算名稱" prop="name">
        <el-input v-model="formData.name" placeholder="例如：2026年5月生活費" size="large" />
      </el-form-item>

      <div class="grid grid-cols-2 gap-4">
        <el-form-item label="週期類型" prop="period_type">
          <el-select v-model="formData.period_type" class="w-full!" :disabled="isEditMode">
            <el-option label="月預算" value="monthly" />
            <el-option label="年預算" value="yearly" />
          </el-select>
        </el-form-item>

        <el-form-item label="起始日（每月幾號）">
          <el-input-number
            v-model="formData.billing_start_day"
            :min="1"
            :max="28"
            :controls="false"
            class="w-full!"
            placeholder="1"
          />
        </el-form-item>
      </div>

      <el-form-item label="總上限金額（選填，留空為不限制）">
        <el-input v-model="formData.total_limit_amount" placeholder="例如：30000">
          <template #prefix>$</template>
        </el-input>
      </el-form-item>

      <el-form-item label="狀態">
        <el-switch v-model="formData.is_active" active-text="啟用" inactive-text="停用" />
      </el-form-item>

      <!-- 分類預算明細 -->
      <div class="mt-2">
        <div class="flex items-center justify-between mb-2">
          <span class="text-sm font-medium text-gray-700 dark:text-zinc-200">分類預算明細</span>
          <el-button size="small" type="primary" plain @click="addItemRow">
            <el-icon class="mr-1"><i-ep-plus /></el-icon>新增分類
          </el-button>
        </div>

        <div v-if="itemRows.length === 0" class="text-xs text-gray-400 dark:text-zinc-500 py-2 text-center bg-gray-50 dark:bg-zinc-700/40 rounded-lg">
          尚未設定分類預算，點擊「新增分類」開始追蹤各類別支出
        </div>

        <div class="space-y-2">
          <div
            v-for="(row, idx) in itemRows"
            :key="idx"
            class="flex items-center gap-2"
          >
            <el-select
              v-model="row.category_id"
              placeholder="選擇支出分類"
              class="flex-1!"
              size="small"
            >
              <el-option
                v-for="cat in expenseCategories"
                :key="cat.id"
                :label="`${cat.icon ?? ''} ${cat.name}`"
                :value="cat.id"
                :disabled="usedCategoryIds.has(cat.id) && row.category_id !== cat.id"
              />
            </el-select>
            <el-input
              v-model="row.limit_amount"
              placeholder="金額上限"
              class="w-28!"
              size="small"
              type="number"
            >
              <template #prefix>$</template>
            </el-input>
            <el-button
              size="small"
              type="danger"
              plain
              circle
              @click="removeItemRow(idx)"
            >
              <el-icon><i-ep-delete /></el-icon>
            </el-button>
          </div>
        </div>
      </div>
    </el-form>
  </BaseFormDialog>
</template>
