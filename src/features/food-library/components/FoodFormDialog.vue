<script setup lang="ts">
import { NUTRITION_INPUT } from '@/config/inputPrecision'
import { validateImageUpload } from '@/core/utils/imageUpload'
import type { FormInstance, FormRules } from 'element-plus'
import type { CreateFoodData, FoodCategory, FoodItem, FoodOptionItem, FoodVendor } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editData?: FoodItem | null
    loading?: boolean
    /** 新增模式下是否顯示代表圖片欄位（需有上傳權限且走線上建立，由頁面 composable 判斷） */
    canAttachImage?: boolean
    /** 啟用中的廠商／分類／過敏原清單（選單用；停用的不能再被選為新值） */
    vendors?: FoodVendor[]
    categories?: FoodCategory[]
    allergenOptions?: FoodOptionItem[]
  }>(),
  {
    loading: false,
    canAttachImage: false,
    vendors: () => [],
    categories: () => [],
    allergenOptions: () => [],
  },
)

/** 後端單筆食物最多 10 個廠商 */
const MAX_VENDORS = 10
const NAME_MAX_LENGTH = 100
const BRAND_MAX_LENGTH = 50
const SERVING_UNIT_MAX_LENGTH = 20
const DESCRIPTION_MAX_LENGTH = 1000

/** 過敏原三態：unknown 不傳／改回未知（null），none 傳 []，listed 傳勾選的代碼 */
type AllergenMode = 'unknown' | 'none' | 'listed'

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  /** imageFile：新增時一併選的代表圖片，未選或不可附圖時為 null */
  (e: 'submit', data: CreateFoodData, imageFile: File | null): void
}>()

const formRef = ref<FormInstance>()
const showAdvanced = ref(false)
const isEditMode = computed(() => !!props.editData)
const imageFile = ref<File | null>(null)
const showImageField = computed(() => !isEditMode.value && props.canAttachImage)

// 表單層級的同步輸入驗證（known-design §4 例外），不合規的檔案不寫回欄位
const handleImageSelect = (file: File): void => {
  const validationError = validateImageUpload(file)
  if (validationError) {
    ElMessage.warning(validationError)
    return
  }
  imageFile.value = file
}

const allergenMode = ref<AllergenMode>('unknown')
const allergenCodes = ref<string[]>([])

// 編輯時，食物原本掛的廠商可能已被停用：保留在選項裡（標示已停用）讓使用者能取消勾選，
// 否則整組取代送出時後端會因停用廠商回 400
const vendorOptions = computed(() => {
  const activeIds = new Set(props.vendors.map((vendor) => vendor.id))
  const inactive = (props.editData?.vendors ?? [])
    .filter((vendor) => !activeIds.has(vendor.id))
    .map((vendor) => ({ id: vendor.id, name: `${vendor.name}（已停用）` }))
  return [...props.vendors.map((vendor) => ({ id: vendor.id, name: vendor.name })), ...inactive]
})
const categoryOptions = computed(() => {
  const edit = props.editData
  const missing =
    edit?.category_id != null && !props.categories.some((item) => item.id === edit.category_id)
  return missing
    ? [
        ...props.categories,
        { id: edit.category_id!, name: `${edit.category_name ?? ''}（已停用）` },
      ]
    : props.categories
})

const formData = reactive<CreateFoodData>({
  name: '',
  brand: '',
  description: '',
  serving_amount: 1,
  serving_unit: '份',
  total_servings: 1,
  calories: 0,
  protein: 0,
  fat: 0,
  carbohydrates: 0,
  sugar: null,
  fiber: null,
  sodium: null,
  saturated_fat: null,
  trans_fat: null,
  vendor_ids: [],
  category_id: null,
  caffeine: null,
})

const rules = reactive<FormRules>({
  name: [
    { required: true, whitespace: true, message: '請輸入名稱', trigger: 'blur' },
    { max: NAME_MAX_LENGTH, message: `名稱最多 ${NAME_MAX_LENGTH} 字`, trigger: 'blur' },
  ],
  brand: [{ max: BRAND_MAX_LENGTH, message: `品牌最多 ${BRAND_MAX_LENGTH} 字`, trigger: 'blur' }],
  description: [
    {
      max: DESCRIPTION_MAX_LENGTH,
      message: `描述最多 ${DESCRIPTION_MAX_LENGTH} 字`,
      trigger: 'blur',
    },
  ],
  protein: [{ required: true, type: 'number', min: 0, message: '請輸入非負數', trigger: 'blur' }],
  fat: [{ required: true, type: 'number', min: 0, message: '請輸入非負數', trigger: 'blur' }],
  carbohydrates: [
    { required: true, type: 'number', min: 0, message: '請輸入非負數', trigger: 'blur' },
  ],
  total_servings: [
    { required: true, type: 'number', min: 0.01, message: '請輸入大於 0 的份數', trigger: 'blur' },
  ],
  calories: [{ required: true, message: '必填', trigger: 'blur' }],
  serving_amount: [{ required: true, message: '必填', trigger: 'blur' }],
  serving_unit: [
    { required: true, whitespace: true, message: '必填', trigger: 'blur' },
    {
      max: SERVING_UNIT_MAX_LENGTH,
      message: `單位最多 ${SERVING_UNIT_MAX_LENGTH} 字`,
      trigger: 'blur',
    },
  ],
})

const resetForm = () => {
  imageFile.value = null
  formData.name = ''
  formData.brand = ''
  formData.description = ''
  formData.serving_amount = 1
  formData.serving_unit = '份'
  formData.total_servings = 1
  formData.calories = 0
  formData.protein = 0
  formData.fat = 0
  formData.carbohydrates = 0
  formData.sugar = null
  formData.fiber = null
  formData.sodium = null
  formData.saturated_fat = null
  formData.trans_fat = null
  formData.vendor_ids = []
  formData.category_id = null
  formData.caffeine = null
  allergenMode.value = 'unknown'
  allergenCodes.value = []
  showAdvanced.value = false
}

watch(
  () => props.editData,
  (newVal) => {
    if (newVal) {
      formData.name = newVal.name
      formData.brand = newVal.brand || ''
      formData.description = newVal.description || ''
      formData.serving_amount = newVal.serving_amount
      formData.serving_unit = newVal.serving_unit
      formData.total_servings = newVal.total_servings
      formData.calories = newVal.calories
      formData.protein = newVal.protein
      formData.sodium = newVal.sodium

      formData.fat = newVal.fat
      formData.saturated_fat = newVal.saturated_fat
      formData.trans_fat = newVal.trans_fat

      formData.carbohydrates = newVal.carbohydrates
      formData.sugar = newVal.sugar
      formData.fiber = newVal.fiber

      formData.vendor_ids = (newVal.vendors ?? []).map((vendor) => vendor.id)
      formData.category_id = newVal.category_id
      formData.caffeine = newVal.caffeine
      if (newVal.allergens == null) {
        allergenMode.value = 'unknown'
        allergenCodes.value = []
      } else if (newVal.allergens.length === 0) {
        allergenMode.value = 'none'
        allergenCodes.value = []
      } else {
        allergenMode.value = 'listed'
        allergenCodes.value = [...newVal.allergens]
      }

      // 依這筆資料決定展開與否，避免上一筆的展開狀態殘留到下一筆
      showAdvanced.value =
        newVal.sodium != null ||
        newVal.sugar != null ||
        newVal.fiber != null ||
        newVal.saturated_fat != null ||
        newVal.trans_fat != null ||
        newVal.caffeine != null
    } else {
      resetForm()
    }
  },
  { immediate: true },
)

const handleSubmit = async (): Promise<void> => {
  if (props.loading || !formRef.value) return
  await formRef.value.validate((valid) => {
    if (!valid) return
    // 「列出」模式但一個都沒勾，等同使用者沒有提供資訊，視為未知，不能誤送成「確認沒有」
    const allergens =
      allergenMode.value === 'none'
        ? []
        : allergenMode.value === 'listed' && allergenCodes.value.length > 0
          ? [...allergenCodes.value]
          : null
    emit(
      'submit',
      { ...formData, vendor_ids: [...(formData.vendor_ids ?? [])], allergens },
      showImageField.value ? imageFile.value : null,
    )
  })
}

const handleDialogClose = () => {
  if (!props.editData) resetForm()
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEditMode ? '編輯食物' : '新增食物'"
    :loading="loading"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    width="600px"
    :close-on-press-escape="false"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleDialogClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top" class="pr-2">
      <p
        v-if="!isEditMode"
        class="mb-4 text-sm leading-relaxed text-amber-800 dark:text-amber-200/90 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 rounded-xl px-3 py-2.5"
      >
        新增後將進入<strong>公開資料庫</strong>（Wiki），其他登入使用者可檢視與編輯。同時系統會自動為你建立一份私人副本，供飲食紀錄使用。
      </p>
      <div class="grid grid-cols-2 gap-4">
        <el-form-item label="食物名稱" prop="name" class="col-span-2">
          <el-input
            :maxlength="NAME_MAX_LENGTH"
            v-model="formData.name"
            placeholder="例如：香煎雞胸肉"
            size="large"
          />
        </el-form-item>
        <el-form-item v-if="showImageField" label="代表圖片（選填）" class="col-span-2">
          <BaseImagePickField
            :model-value="imageFile"
            :disabled="loading"
            @update:model-value="imageFile = $event"
            @select="handleImageSelect"
          />
        </el-form-item>
        <el-form-item label="品牌 (選填)" prop="brand">
          <el-input
            :maxlength="BRAND_MAX_LENGTH"
            v-model="formData.brand"
            placeholder="例如：Costco"
          />
        </el-form-item>
        <el-form-item label="描述 (選填)" prop="description">
          <el-input
            :maxlength="DESCRIPTION_MAX_LENGTH"
            v-model="formData.description"
            placeholder="例如：去皮、無油煎"
          />
        </el-form-item>
        <el-form-item label="廠商 (選填，可多選)" class="col-span-2">
          <el-select
            v-model="formData.vendor_ids"
            multiple
            filterable
            collapse-tags
            collapse-tags-tooltip
            :multiple-limit="MAX_VENDORS"
            placeholder="在哪裡買得到，例如：全家、7-11"
            class="w-full"
          >
            <el-option
              v-for="vendor in vendorOptions"
              :key="vendor.id"
              :label="vendor.name"
              :value="vendor.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="分類 (選填)" class="col-span-2">
          <el-select
            v-model="formData.category_id"
            clearable
            filterable
            :value-on-clear="null"
            placeholder="例如：飯糰壽司、飲料"
            class="w-full"
          >
            <el-option
              v-for="category in categoryOptions"
              :key="category.id"
              :label="category.name"
              :value="category.id"
            />
          </el-select>
        </el-form-item>
      </div>

      <div
        class="p-4 bg-gray-50 dark:bg-zinc-700/30 rounded-xl mb-6 border border-gray-100 dark:border-zinc-700 mt-4"
      >
        <h4 class="text-xs font-bold text-gray-400 uppercase mb-3 tracking-wider">Serving Size</h4>
        <div class="grid grid-cols-3 gap-3">
          <el-form-item label="數量" prop="serving_amount" class="col-span-1">
            <el-input-number
              v-model="formData.serving_amount"
              :min="0.01"
              v-bind="NUTRITION_INPUT.serving"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <el-form-item label="單位" prop="serving_unit" class="col-span-1">
            <el-input
              :maxlength="SERVING_UNIT_MAX_LENGTH"
              v-model="formData.serving_unit"
              placeholder="g"
            />
          </el-form-item>
          <el-form-item label="包裝含份數" prop="total_servings" class="col-span-1">
            <el-input-number
              v-model="formData.total_servings"
              :min="0.01"
              v-bind="NUTRITION_INPUT.serving"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
        </div>
      </div>

      <div
        class="p-4 bg-indigo-50/50 dark:bg-indigo-900/10 rounded-xl border border-indigo-100 dark:border-indigo-900/30"
      >
        <h4 class="text-xs font-bold text-indigo-400 uppercase mb-3 tracking-wider">
          Macros (Per Serving)
        </h4>

        <el-form-item label="熱量 (Calories)" prop="calories">
          <el-input-number
            v-model="formData.calories"
            :min="0"
            v-bind="NUTRITION_INPUT.calories"
            class="w-full!"
            size="large"
          />
        </el-form-item>

        <div class="grid grid-cols-3 gap-3">
          <el-form-item label="蛋白質 (P)" prop="protein">
            <el-input-number
              v-model="formData.protein"
              :min="0"
              v-bind="NUTRITION_INPUT.macros"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <el-form-item label="脂肪 (F)" prop="fat">
            <el-input-number
              v-model="formData.fat"
              :min="0"
              v-bind="NUTRITION_INPUT.macros"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <el-form-item label="碳水 (C)" prop="carbohydrates">
            <el-input-number
              v-model="formData.carbohydrates"
              :min="0"
              v-bind="NUTRITION_INPUT.macros"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
        </div>
      </div>

      <div class="mt-4">
        <button
          type="button"
          :aria-expanded="showAdvanced"
          aria-controls="food-advanced-nutrition"
          @click="showAdvanced = !showAdvanced"
          class="flex items-center gap-1 text-sm text-gray-500 font-bold hover:text-indigo-600 transition mb-3"
        >
          <el-icon :class="{ 'rotate-180': showAdvanced }" class="transition-transform">
            <i-ep-arrow-down />
          </el-icon>
          {{ showAdvanced ? '收起詳細資訊' : '展開詳細資訊 (糖、纖維、鈉...)' }}
        </button>

        <div
          v-show="showAdvanced"
          id="food-advanced-nutrition"
          class="p-4 rounded-xl border border-gray-100 dark:border-zinc-700 grid grid-cols-2 gap-4 bg-white dark:bg-zinc-800"
        >
          <el-form-item label="糖 (Sugar)">
            <el-input-number
              v-model="formData.sugar"
              :min="0"
              :value-on-clear="null"
              v-bind="NUTRITION_INPUT.macros"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <el-form-item label="膳食纖維 (Fiber)">
            <el-input-number
              v-model="formData.fiber"
              :min="0"
              :value-on-clear="null"
              v-bind="NUTRITION_INPUT.macros"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <el-form-item label="鈉 (Sodium - mg)">
            <el-input-number
              v-model="formData.sodium"
              :min="0"
              :value-on-clear="null"
              v-bind="NUTRITION_INPUT.sodium"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <el-form-item label="咖啡因 (mg / 每份)">
            <el-input-number
              v-model="formData.caffeine"
              :min="0"
              :value-on-clear="null"
              v-bind="NUTRITION_INPUT.macros"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <div class="col-span-2 border-t my-1"></div>
          <el-form-item label="飽和脂肪">
            <el-input-number
              v-model="formData.saturated_fat"
              :min="0"
              :value-on-clear="null"
              v-bind="NUTRITION_INPUT.macros"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <el-form-item label="反式脂肪">
            <el-input-number
              v-model="formData.trans_fat"
              :min="0"
              :value-on-clear="null"
              v-bind="NUTRITION_INPUT.macros"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <div class="col-span-2 border-t my-1"></div>
          <el-form-item label="過敏原" class="col-span-2">
            <div class="w-full space-y-2">
              <!-- 未知與「確認沒有」意義不同：未知代表來源沒提供，不是安全 -->
              <el-radio-group v-model="allergenMode" size="small">
                <el-radio-button label="未知" value="unknown" />
                <el-radio-button label="確認沒有" value="none" />
                <el-radio-button label="有以下過敏原" value="listed" />
              </el-radio-group>
              <el-select
                v-if="allergenMode === 'listed'"
                v-model="allergenCodes"
                multiple
                collapse-tags
                collapse-tags-tooltip
                placeholder="選擇含有的過敏原"
                class="w-full"
              >
                <el-option
                  v-for="option in allergenOptions"
                  :key="option.value"
                  :label="option.label"
                  :value="option.value"
                />
              </el-select>
            </div>
          </el-form-item>
        </div>
      </div>
    </el-form>

    <template #footer-left>
      <span v-if="isEditMode">編輯模式</span>
      <span v-else>新增模式</span>
    </template>
  </BaseFormDialog>
</template>
