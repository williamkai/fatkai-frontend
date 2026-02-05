<script setup lang="ts">
import { ref, reactive, watch, computed } from 'vue'
import { type FormInstance, type FormRules, ElMessage } from 'element-plus'
import { foodItemAPI, type FoodItem, type CreateFoodData } from '@/api/food-item'
import { ArrowDown } from '@element-plus/icons-vue'
// 1. 【接收指令】: 這裡接收父層傳來的 "true" (要開) 和 "null" (是新增)
const props = defineProps<{
  modelValue: boolean
  editData?: FoodItem | null
}>()
// 2. 【準備工具】: 定義我們要用來發送訊號的工具 (成功信號、關閉信號)
const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'success'): void
}>()

const formRef = ref<FormInstance>()
const isSubmitting = ref(false)
const showAdvanced = ref(false) // 控制進階選項展開
// 3. 【計算狀態】: 判斷現在是不是編輯模式 (有 editData 就是 true，沒有就是 false)
// 新增模式下，這裡是 false
const isEditMode = computed(() => !!props.editData)
// 4. 【建立表格】: 這是這一頁最重要的變數，所有的輸入框都綁定在這裡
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
  sugar: 0,
  fiber: 0,
  sodium: 0,
  saturated_fat: 0,
  trans_fat: 0,
})
// 5. 【定義驗證規則】: 規定哪些欄位沒填不能送出
const rules = reactive<FormRules>({
  name: [{ required: true, message: '請輸入名稱', trigger: 'blur' }],
  calories: [{ required: true, message: '必填', trigger: 'blur' }],
  serving_amount: [{ required: true, message: '必填', trigger: 'blur' }],
  serving_unit: [{ required: true, message: '必填', trigger: 'blur' }],
})

// 6. 【重置函式】: 負責把表格洗白，變回預設值
const resetForm = () => {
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
  formData.sugar = 0
  formData.fiber = 0
  formData.sodium = 0
  formData.saturated_fat = 0
  formData.trans_fat = 0
  showAdvanced.value = false
}

// 7. 【大腦監聽器】: 當父層傳入的 editData 改變時 (例如點了新增或編輯)
watch(
  () => props.editData,
  (newVal) => {
    if (newVal) {
      formData.name = newVal.name
      formData.brand = newVal.brand || ''
      formData.description = newVal.description || ''
      formData.serving_amount = newVal.serving.amount
      formData.serving_unit = newVal.serving.unit
      formData.total_servings = newVal.serving.total_servings
      formData.calories = newVal.nutrition.calories
      formData.protein = newVal.nutrition.protein
      formData.sodium = newVal.nutrition.sodium || 0

      formData.fat = newVal.nutrition.fat_info.total
      formData.saturated_fat = newVal.nutrition.fat_info.saturated || 0
      formData.trans_fat = newVal.nutrition.fat_info.trans || 0

      formData.carbohydrates = newVal.nutrition.carb_info.total
      formData.sugar = newVal.nutrition.carb_info.sugar || 0
      formData.fiber = newVal.nutrition.carb_info.fiber || 0

      // 如果有進階數據，自動展開方便查看
      if (formData.sodium || formData.sugar || formData.fiber || formData.saturated_fat) {
        showAdvanced.value = true
      }
    }
    // 如果 newVal 是 null (代表是新增)，就執行洗白動作
    else {
      resetForm()
    }
  },
  { immediate: true }, // 重要：一載入元件就先檢查一次
)

// 8. 【送出函式】: 當使用者按下「確認新增」時執行
const handleSubmit = async () => {
  if (!formRef.value) return
  // 先檢查有沒有必填沒填
  await formRef.value.validate(async (valid) => {
    if (valid) {
      isSubmitting.value = true // 開啟按鈕轉圈圈
      try {
        // 判斷是「更新」還是「新增」，呼叫不同的 API
        if (isEditMode.value && props.editData?.id) {
          await foodItemAPI.update(props.editData.id, formData)
          ElMessage.success('更新成功！')
        } else {
          await foodItemAPI.create(formData)
          ElMessage.success('新增成功！')
        }
        // API 成功後，發送訊號通知父層
        emit('success') // 父層聽到這個，就會去刷新列表
        emit('update:modelValue', false) // 通知父層把 showDialog 設為 false (關閉視窗)
      } catch (error) {
        console.error(error)
      } finally {
        isSubmitting.value = false // 關閉按鈕轉圈圈
      }
    }
  })
}
// 9. 【關閉函式】: 當使用者按「取消」或右上角叉叉時執行
const handleClose = () => {
  emit('update:modelValue', false)
  if (!props.editData) resetForm()
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="isEditMode ? '編輯食物' : '新增食物'"
    width="90%"
    align-center
    destroy-on-close
    class="!w-full !h-full md:!w-[600px] md:!h-auto md:!rounded-2xl !bg-white dark:!bg-zinc-900 dark:!border dark:!border-zinc-700 custom-food-dialog"
    @close="handleClose"
  >
    <el-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-position="top"
      class="max-h-[70vh] overflow-y-auto pr-2 custom-scrollbar"
    >
      <div class="grid grid-cols-2 gap-4">
        <el-form-item label="食物名稱" prop="name" class="col-span-2">
          <el-input v-model="formData.name" placeholder="例如：香煎雞胸肉" size="large" />
        </el-form-item>
        <el-form-item label="品牌 (選填)" prop="brand">
          <el-input v-model="formData.brand" placeholder="例如：Costco" />
        </el-form-item>
        <el-form-item label="描述 (選填)" prop="description">
          <el-input v-model="formData.description" placeholder="例如：去皮、無油煎" />
        </el-form-item>
      </div>

      <div
        class="p-4 bg-gray-50 dark:bg-zinc-700/30 rounded-xl mb-6 border border-gray-100 dark:border-zinc-700"
      >
        <h4 class="text-xs font-bold text-gray-400 uppercase mb-3 tracking-wider">Serving Size</h4>
        <div class="grid grid-cols-3 gap-3">
          <el-form-item label="數量" prop="serving_amount" class="col-span-1">
            <el-input-number
              v-model="formData.serving_amount"
              :min="0.1"
              :precision="1"
              :controls="false"
              class="!w-full"
            />
          </el-form-item>
          <el-form-item label="單位" prop="serving_unit" class="col-span-1">
            <el-input v-model="formData.serving_unit" placeholder="g" />
          </el-form-item>
          <el-form-item label="包裝含份數" prop="total_servings" class="col-span-1">
            <el-input-number
              v-model="formData.total_servings"
              :min="1"
              :precision="0"
              :controls="false"
              class="!w-full"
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
          <el-input-number v-model="formData.calories" :min="0" class="!w-full" size="large" />
        </el-form-item>

        <div class="grid grid-cols-3 gap-3">
          <el-form-item label="蛋白質 (P)" prop="protein">
            <el-input-number
              v-model="formData.protein"
              :min="0"
              :precision="1"
              :controls="false"
              class="!w-full"
            />
          </el-form-item>
          <el-form-item label="脂肪 (F)" prop="fat">
            <el-input-number
              v-model="formData.fat"
              :min="0"
              :precision="1"
              :controls="false"
              class="!w-full"
            />
          </el-form-item>
          <el-form-item label="碳水 (C)" prop="carbohydrates">
            <el-input-number
              v-model="formData.carbohydrates"
              :min="0"
              :precision="1"
              :controls="false"
              class="!w-full"
            />
          </el-form-item>
        </div>
      </div>

      <div class="mt-4">
        <button
          type="button"
          @click="showAdvanced = !showAdvanced"
          class="flex items-center gap-1 text-sm text-gray-500 font-bold hover:text-indigo-600 transition mb-3"
        >
          <el-icon :class="{ 'rotate-180': showAdvanced }" class="transition-transform"
            ><ArrowDown
          /></el-icon>
          {{ showAdvanced ? '收起詳細資訊' : '展開詳細資訊 (糖、纖維、鈉...)' }}
        </button>

        <div
          v-show="showAdvanced"
          class="p-4 rounded-xl border border-gray-100 dark:border-zinc-700 grid grid-cols-2 gap-4 bg-white dark:bg-zinc-800"
        >
          <el-form-item label="糖 (Sugar)">
            <el-input-number
              v-model="formData.sugar"
              :min="0"
              :precision="1"
              :controls="false"
              class="!w-full"
            />
          </el-form-item>
          <el-form-item label="膳食纖維 (Fiber)">
            <el-input-number
              v-model="formData.fiber"
              :min="0"
              :precision="1"
              :controls="false"
              class="!w-full"
            />
          </el-form-item>
          <el-form-item label="鈉 (Sodium - mg)">
            <el-input-number
              v-model="formData.sodium"
              :min="0"
              :precision="0"
              :controls="false"
              class="!w-full"
            />
          </el-form-item>
          <div class="col-span-2 border-t my-1"></div>
          <el-form-item label="飽和脂肪">
            <el-input-number
              v-model="formData.saturated_fat"
              :min="0"
              :precision="1"
              :controls="false"
              class="!w-full"
            />
          </el-form-item>
          <el-form-item label="反式脂肪">
            <el-input-number
              v-model="formData.trans_fat"
              :min="0"
              :precision="1"
              :controls="false"
              class="!w-full"
            />
          </el-form-item>
        </div>
      </div>
    </el-form>

    <template #footer>
      <div class="flex justify-between items-center">
        <div class="text-xs text-gray-400">
          <span v-if="isEditMode">編輯模式</span>
          <span v-else>新增模式</span>
        </div>
        <div class="flex gap-3">
          <el-button @click="handleClose">取消</el-button>
          <el-button type="primary" :loading="isSubmitting" @click="handleSubmit">
            {{ isEditMode ? '儲存變更' : '確認新增' }}
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<style>
/* ==================================================
   本地化樣式修正 (只針對 custom-food-dialog 生效)
   ================================================== */

/* 1. 修正 Label 顏色 (暗色模式) */
.dark .custom-food-dialog .el-form-item__label {
  color: #e4e4e7 !important; /* zinc-200 */
}

/* 2. 修正所有 Input 與 Textarea 的背景與邊框 */
.dark .custom-food-dialog .el-input__wrapper,
.dark .custom-food-dialog .el-textarea__inner {
  background-color: #27272a !important; /* zinc-800 */
  box-shadow: 0 0 0 1px #3f3f46 inset !important; /* zinc-700 */
}

/* 3. 修正 Input 聚焦時的顏色 */
.dark .custom-food-dialog .el-input__wrapper.is-focus {
  box-shadow: 0 0 0 1px #6366f1 inset !important; /* indigo-500 */
}

/* 4. 修正 Input 內部的文字顏色 */
.dark .custom-food-dialog .el-input__inner {
  color: white !important;
}

/* 5. 修正數字輸入框的左右加減按鈕 */
.dark .custom-food-dialog .el-input-number__decrease,
.dark .custom-food-dialog .el-input-number__increase {
  background-color: #18181b !important; /* zinc-950 */
  color: #a1a1aa !important; /* zinc-400 */
  border-color: #3f3f46 !important; /* zinc-700 */
}
.dark .custom-food-dialog .el-input-number__decrease:hover,
.dark .custom-food-dialog .el-input-number__increase:hover {
  color: #6366f1 !important; /* indigo-500 */
}

/* 6. 修正標題與 Header */
.custom-food-dialog .el-dialog__title {
  font-size: 1.25rem;
  font-weight: 900;
  color: #111827;
}
.dark .custom-food-dialog .el-dialog__title {
  color: #f3f4f6;
}
.custom-food-dialog .el-dialog__headerbtn .el-dialog__close {
  color: #9ca3af;
}
.custom-food-dialog .el-dialog__headerbtn .el-dialog__close:hover {
  color: #6366f1;
}

/* 7. 修正下拉選單 (Select) 的字體顏色 */
/* 注意：Select 下拉選單因為是另外生成的 Popper，通常不受 dialog class 控制，
   但如果只是要改輸入框本身的顯示，上面的 Input 規則已經涵蓋了。
   如果要改「彈出來的選單」，那個真的必須寫在全域，
   但目前這樣改應該已經解決 90% 的「白底黑字」衝突了。 */
</style>
