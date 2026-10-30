<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import { useFormFieldErrors } from '../composables/useFormFieldErrors'
import { FINANCE_CATEGORY_PRESET_COLORS } from '../constants/categoryColors'
import { FINANCE_NAME_MAX_LENGTH } from '../constants'
import { maxLengthRule } from '../utils/maxLengthRule'
import type { CategoryItem, CategoryType, CreateCategoryData, UpdateCategoryData } from '../types'

const props = defineProps<{
  modelValue: boolean
  editItem?: CategoryItem | null
  incomeCategories: CategoryItem[]
  expenseCategories: CategoryItem[]
  loading?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: CreateCategoryData | UpdateCategoryData, id?: number): void
}>()

const formRef = ref<FormInstance>()
const { onValidate, fieldAttrs, errorId, reset: resetFieldErrors } = useFormFieldErrors()
const isEditMode = computed(() => !!props.editItem)

interface FormState {
  category_type: CategoryType
  name: string
  icon: string
  color: string
  parent_id: number | null
  sort_order: number
}

const defaultForm = (): FormState => ({
  category_type: 'expense',
  name: '',
  icon: '',
  color: '',
  parent_id: null,
  sort_order: 0,
})

const formData = reactive<FormState>(defaultForm())

const rules: FormRules = {
  category_type: [{ required: true, message: '請選擇分類類型', trigger: 'change' }],
  name: [
    { required: true, whitespace: true, message: '請輸入分類名稱', trigger: 'blur' },
    maxLengthRule('分類名稱', FINANCE_NAME_MAX_LENGTH),
  ],
}

/** 同 category_type 的頂層分類（parent_id === null）供選擇父分類 */
const parentOptions = computed(() => {
  const pool =
    formData.category_type === 'income' ? props.incomeCategories : props.expenseCategories
  return pool.filter((c) => c.parent_id === null)
})

/** 切換類型時重置父分類選項 */
watch(
  () => formData.category_type,
  () => {
    formData.parent_id = null
  },
)

const resetForm = () => {
  Object.assign(formData, defaultForm())
  formRef.value?.clearValidate()
  resetFieldErrors()
}

watch(
  () => props.editItem,
  (item) => {
    if (item) {
      formData.category_type = item.category_type
      formData.name = item.name
      formData.icon = item.icon ?? ''
      formData.color = item.color ?? ''
      formData.parent_id = item.parent_id
      formData.sort_order = item.sort_order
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
    if (isEditMode.value && props.editItem) {
      const data: UpdateCategoryData = {
        name: formData.name.trim(),
        // 清空輸入框要送 null 才能清掉舊圖示；undefined 會被後端視為不變
        icon: formData.icon || null,
        color: formData.color || null,
        sort_order: formData.sort_order,
      }
      emit('submit', data, props.editItem.id)
    } else {
      const data: CreateCategoryData = {
        category_type: formData.category_type,
        name: formData.name.trim(),
        icon: formData.icon || undefined,
        color: formData.color || undefined,
        parent_id: formData.parent_id ?? undefined,
        sort_order: formData.sort_order,
      }
      emit('submit', data)
    }
  })
}

const handleClose = () => {
  if (!props.editItem) resetForm()
}

const categoryTypeOptions: { label: string; value: CategoryType; icon: string }[] = [
  { label: '支出', value: 'expense', icon: '💸' },
  { label: '收入', value: 'income', icon: '💰' },
]

const PRESET_COLORS = FINANCE_CATEGORY_PRESET_COLORS
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEditMode ? '編輯分類' : '新增分類'"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    :loading="loading"
    width="480px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleClose"
  >
    <el-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-position="top"
      @validate="onValidate"
    >
      <!-- 分類類型（新增時才能選） -->
      <el-form-item label="分類類型" prop="category_type">
        <div class="flex gap-3 w-full">
          <button
            v-for="opt in categoryTypeOptions"
            :key="opt.value"
            type="button"
            :disabled="isEditMode"
            class="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border-2 text-sm font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            :class="
              formData.category_type === opt.value
                ? opt.value === 'expense'
                  ? 'border-red-400 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400'
                  : 'border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400'
                : 'border-gray-200 dark:border-zinc-700 text-gray-500 dark:text-gray-400 hover:border-gray-300 dark:hover:border-zinc-600'
            "
            @click="formData.category_type = opt.value"
          >
            <span>{{ opt.icon }}</span>
            <span>{{ opt.label }}</span>
          </button>
        </div>
      </el-form-item>

      <!-- 分類名稱 -->
      <el-form-item label="分類名稱" prop="name">
        <el-input
          v-model="formData.name"
          placeholder="例如：外食、薪資"
          size="large"
          v-bind="fieldAttrs('name')"
        />
        <template #error="{ error }">
          <div :id="errorId('name')" class="el-form-item__error">{{ error }}</div>
        </template>
      </el-form-item>

      <!-- 父分類（新增時才能選，編輯時不可更動） -->
      <el-form-item v-if="!isEditMode" label="父分類（選填）">
        <el-select
          v-model="formData.parent_id"
          placeholder="選擇父分類（不選則為頂層分類）"
          clearable
          class="w-full"
        >
          <el-option
            v-for="c in parentOptions"
            :key="c.id"
            :label="`${c.icon ? c.icon + ' ' : ''}${c.name}`"
            :value="c.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-else-if="editItem?.parent" label="父分類">
        <el-tag effect="plain" type="info">
          {{ editItem.parent.icon ? editItem.parent.icon + ' ' : '' }}{{ editItem.parent.name }}
        </el-tag>
        <span class="text-xs text-gray-400 dark:text-zinc-500 ml-2">父分類建立後不可變更</span>
      </el-form-item>

      <!-- 圖示 -->
      <el-form-item label="圖示（選填，emoji）">
        <el-input v-model="formData.icon" placeholder="例如：🍜" maxlength="10" />
      </el-form-item>

      <!-- 顏色 -->
      <el-form-item label="顏色（選填）">
        <div class="w-full space-y-2">
          <!-- 色塊調色盤 -->
          <div class="grid grid-cols-8 gap-2">
            <!-- 無顏色選項 -->
            <button
              type="button"
              title="無顏色"
              class="w-8 h-8 rounded-lg border-2 flex items-center justify-center transition-all duration-150 bg-[repeating-linear-gradient(45deg,#d1d5db_0px,#d1d5db_3px,transparent_3px,transparent_8px)] dark:bg-[repeating-linear-gradient(45deg,#52525b_0px,#52525b_3px,transparent_3px,transparent_8px)]"
              :class="
                !formData.color
                  ? 'border-gray-400 dark:border-zinc-400'
                  : 'border-gray-200 dark:border-zinc-700 hover:border-gray-400 dark:hover:border-zinc-500'
              "
              @click="formData.color = ''"
            >
              <el-icon v-if="!formData.color" class="text-gray-500 dark:text-zinc-400 text-xs">
                <i-ep-close />
              </el-icon>
            </button>

            <!-- 預設色塊 -->
            <button
              v-for="hex in PRESET_COLORS"
              :key="hex"
              type="button"
              :title="hex"
              class="w-8 h-8 rounded-lg border-2 flex items-center justify-center transition-all duration-150"
              :style="{ backgroundColor: hex }"
              :class="
                formData.color === hex
                  ? 'border-white dark:border-zinc-200 scale-110 shadow-md'
                  : 'border-transparent hover:scale-105 hover:shadow-sm'
              "
              @click="formData.color = hex"
            >
              <el-icon v-if="formData.color === hex" class="text-white text-xs drop-shadow">
                <i-ep-check />
              </el-icon>
            </button>
          </div>

          <!-- 目前選色預覽 -->
          <div
            v-if="formData.color"
            class="flex items-center gap-2 text-xs text-gray-400 dark:text-zinc-500"
          >
            <span
              class="inline-block w-4 h-4 rounded-full border border-white/30 shadow-sm"
              :style="{ backgroundColor: formData.color }"
            />
            <span class="font-mono">{{ formData.color }}</span>
          </div>
        </div>
      </el-form-item>

      <!-- 排序 -->
      <el-form-item label="排序權重">
        <el-input-number
          v-model="formData.sort_order"
          :min="0"
          :max="9999"
          :controls="false"
          class="w-full!"
          placeholder="0（數字越小越靠前）"
        />
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
