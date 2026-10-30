<script setup lang="ts">
import { FINANCE_BUDGET_ITEMS_MAX } from '@/features/finance/constants'
import type { FormInstance, FormRules } from 'element-plus'
import type {
  BudgetItem,
  BudgetItemCreate,
  CategoryItem,
  CreateBudgetData,
  UpdateBudgetData,
} from '../types'
import { createPositiveAmountValidator, parseFinanceAmount } from '../utils/positiveAmountValidator'
import { maxLengthRule } from '../utils/maxLengthRule'
import { FINANCE_NAME_MAX_LENGTH } from '../constants'

const props = defineProps<{
  modelValue: boolean
  editData?: BudgetItem | null
  expenseCategories: CategoryItem[]
  loading?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: CreateBudgetData | UpdateBudgetData, id?: number): void
  (e: 'validation-error', message: string): void
}>()

const formRef = ref<FormInstance>()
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

const isYearly = computed(() => formData.period_type === 'yearly')
/** monthly: 每月起算日 1～31；yearly: 起算月份 1～12（對齊後端 BudgetCreate） */
const billingStartMax = computed(() => (isYearly.value ? 12 : 31))
const billingStartLabel = computed(() =>
  isYearly.value ? '起算月份（1～12）' : '起算日（每月幾號）',
)

// 編輯分類明細的臨時清單（每行含 category_id + limit_amount）
interface BudgetItemRow {
  _key: number
  category_id: number | null
  limit_amount: string
}

let tempRowIdCounter = 0
const nextTempRowId = (): number => ++tempRowIdCounter

const itemRows = ref<BudgetItemRow[]>([])

const isItemRowsFull = computed(() => itemRows.value.length >= FINANCE_BUDGET_ITEMS_MAX)

const addItemRow = () => {
  if (isItemRowsFull.value) return
  itemRows.value.push({ _key: nextTempRowId(), category_id: null, limit_amount: '' })
}

const removeItemRow = (index: number) => {
  itemRows.value.splice(index, 1)
}

/** 支出分類 id → 項目（供階層 label／父子判斷） */
const categoryById = computed(() => {
  const map = new Map<number, CategoryItem>()
  for (const cat of props.expenseCategories) {
    map.set(cat.id, cat)
  }
  return map
})

/** 對齊後端：直接父子不可同時出現在同一預算 */
const categoriesOverlap = (a: number, b: number): boolean => {
  if (a === b) return true
  const catA = categoryById.value.get(a)
  const catB = categoryById.value.get(b)
  if (!catA || !catB) return false
  return catA.parent_id === b || catB.parent_id === a
}

/** 預先計算目前哪些 category_id 應該被停用 (Set 搜尋效率為 O(1)) */
const disabledCategoryIds = computed(() => {
  const disabledSet = new Set<number>()
  const selectedIds = itemRows.value
    .map((r) => r.category_id)
    .filter((id): id is number => id != null)

  if (selectedIds.length === 0) return disabledSet

  for (const cat of props.expenseCategories) {
    for (const selectedId of selectedIds) {
      if (categoriesOverlap(cat.id, selectedId)) {
        disabledSet.add(cat.id)
        break
      }
    }
  }
  return disabledSet
})

const isCategoryOptionDisabled = (catId: number, currentRowCategoryId: number | null): boolean => {
  if (currentRowCategoryId === catId) return false
  return disabledCategoryIds.value.has(catId)
}

const categoryOptionLabel = (cat: CategoryItem): string => {
  const icon = cat.icon ? `${cat.icon} ` : ''
  if (cat.parent_id != null) {
    const parent = categoryById.value.get(cat.parent_id)
    if (parent) return `${icon}${parent.name} / ${cat.name}`
  }
  return `${icon}${cat.name}`
}

const hasOverlappingBudgetCategories = (categoryIds: number[]): boolean => {
  for (const [i, categoryId] of categoryIds.entries()) {
    for (const otherCategoryId of categoryIds.slice(i + 1)) {
      if (categoriesOverlap(categoryId, otherCategoryId)) return true
    }
  }
  return false
}

const rules: FormRules = {
  name: [
    { required: true, whitespace: true, message: '請輸入預算名稱', trigger: 'blur' },
    maxLengthRule('預算名稱', FINANCE_NAME_MAX_LENGTH),
  ],
  period_type: [{ required: true, message: '請選擇週期類型', trigger: 'change' }],
  total_limit_amount: [
    {
      validator: createPositiveAmountValidator('總限額須大於 0', { allowEmpty: true }),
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
      formData.total_limit_amount =
        newVal.total_limit_amount != null ? String(newVal.total_limit_amount) : ''
      formData.is_active = newVal.is_active
      itemRows.value = (newVal.items ?? []).map((it) => ({
        _key: nextTempRowId(),
        category_id: it.category_id,
        limit_amount: String(it.limit_amount),
      }))
    } else {
      resetForm()
    }
  },
  { immediate: true },
)

// 切換週期時把超出範圍的起算值 clamp 到新上限（新增模式）
watch(
  () => formData.period_type,
  () => {
    const max = billingStartMax.value
    const day = formData.billing_start_day ?? 1
    if (day > max) {
      formData.billing_start_day = max
    } else if (day < 1) {
      formData.billing_start_day = 1
    }
  },
)

const handleSubmit = async () => {
  if (props.loading || !formRef.value) return
  await formRef.value.validate((valid) => {
    if (!valid) return

    // 驗證 items：有 category 則 limit_amount 必填且須為正數
    const hasInvalidRow = itemRows.value.some(
      (r) => r.category_id && (parseFinanceAmount(r.limit_amount) ?? 0) <= 0,
    )
    if (hasInvalidRow) {
      emit('validation-error', '每個分類預算項目都必須填入有效的正數金額')
      return
    }

    const validItems: BudgetItemCreate[] = itemRows.value
      .filter((r): r is BudgetItemRow & { category_id: number } =>
        Boolean(r.category_id && r.limit_amount),
      )
      .map((r) => ({
        category_id: r.category_id,
        limit_amount: String(r.limit_amount).trim(),
      }))

    if (hasOverlappingBudgetCategories(validItems.map((it) => it.category_id))) {
      emit('validation-error', '同一預算不可同時設定父分類與其子分類')
      return
    }

    // 正規化：API 可能帶入 number，表單／寫入一律字串；空 → null／undefined
    const limit = String(formData.total_limit_amount ?? '').trim()

    if (isEditMode.value && props.editData?.id) {
      const updateData: UpdateBudgetData = {
        name: formData.name.trim(),
        billing_start_day: formData.billing_start_day,
        // 空字串送 null，讓後端 exclude_unset 能清除既有上限
        total_limit_amount: limit === '' ? null : limit,
        is_active: formData.is_active,
        items: validItems,
      }
      emit('submit', updateData, props.editData.id)
    } else {
      emit('submit', {
        ...formData,
        name: formData.name.trim(),
        total_limit_amount: limit || undefined,
        items: validItems,
      })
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
    :loading="loading"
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

        <el-form-item :label="billingStartLabel">
          <el-input-number
            v-model="formData.billing_start_day"
            :min="1"
            :max="billingStartMax"
            :precision="0"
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
          <span class="text-sm font-medium text-gray-700 dark:text-zinc-200">
            分類預算明細
            <span class="text-xs text-gray-400 dark:text-zinc-500 font-normal">
              （{{ itemRows.length }}/{{ FINANCE_BUDGET_ITEMS_MAX }}）
            </span>
          </span>
          <el-button
            size="small"
            type="primary"
            plain
            :disabled="isItemRowsFull"
            @click="addItemRow"
          >
            <el-icon class="mr-1"><i-ep-plus /></el-icon>新增分類
          </el-button>
        </div>

        <div
          v-if="itemRows.length === 0"
          class="text-xs text-gray-400 dark:text-zinc-500 py-2 text-center bg-gray-50 dark:bg-zinc-700/40 rounded-lg"
        >
          尚未設定分類預算，點擊「新增分類」開始追蹤各類別支出
        </div>

        <ul class="space-y-2">
          <li v-for="(row, idx) in itemRows" :key="row._key" class="flex items-center gap-2">
            <el-select
              v-model="row.category_id"
              placeholder="選擇支出分類"
              class="flex-1!"
              size="small"
            >
              <el-option
                v-for="cat in expenseCategories"
                :key="cat.id"
                :label="categoryOptionLabel(cat)"
                :value="cat.id"
                :disabled="isCategoryOptionDisabled(cat.id, row.category_id)"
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
              aria-label="移除此分類預算"
              @click="removeItemRow(idx)"
            >
              <el-icon><i-ep-delete /></el-icon>
            </el-button>
          </li>
        </ul>
      </div>
    </el-form>
  </BaseFormDialog>
</template>
