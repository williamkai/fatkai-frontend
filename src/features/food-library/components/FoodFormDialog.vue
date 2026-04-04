<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import { foodItemAPI } from '../api'
import type { CreateFoodData, FoodItem } from '../types'

const props = defineProps<{
  modelValue: boolean
  editData?: FoodItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'success'): void
}>()

const formRef = ref<FormInstance>()
const isSubmitting = ref(false)
const showAdvanced = ref(false)
const isEditMode = computed(() => !!props.editData)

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

const rules = reactive<FormRules>({
  name: [{ required: true, message: '請輸入名稱', trigger: 'blur' }],
  calories: [{ required: true, message: '必填', trigger: 'blur' }],
  serving_amount: [{ required: true, message: '必填', trigger: 'blur' }],
  serving_unit: [{ required: true, message: '必填', trigger: 'blur' }],
})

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
      formData.sodium = newVal.sodium || 0

      formData.fat = newVal.fat
      formData.saturated_fat = newVal.saturated_fat || 0
      formData.trans_fat = newVal.trans_fat || 0

      formData.carbohydrates = newVal.carbohydrates
      formData.sugar = newVal.sugar || 0
      formData.fiber = newVal.fiber || 0

      if (formData.sodium || formData.sugar || formData.fiber || formData.saturated_fat) {
        showAdvanced.value = true
      }
    } else {
      resetForm()
    }
  },
  { immediate: true },
)

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (valid) {
      isSubmitting.value = true
      try {
        let response
        if (isEditMode.value && props.editData?.id) {
          response = await foodItemAPI.update(props.editData.id, formData)
          ElMessage.success('更新成功！')
        } else {
          response = await foodItemAPI.create(formData)
          ElMessage.success('新增成功！')
        }
        if (response.result) {
          ElMessage.success(isEditMode.value ? '更新成功！' : '新增成功！')
          emit('success')
          emit('update:modelValue', false) // 成功才關閉視窗
        } else {
          // API 回傳失敗 (例如：名稱重複等商業邏輯錯誤)
          ElMessage.error(response.message || '儲存失敗，請檢查資料')
          // 注意：這裡不發送 'update:modelValue', false，讓視窗保持開啟
        }
      } catch (error) {
        // 🔴 這裡什麼訊息都不用寫！
        // 全域 handleError 已經幫你跳出 ElMessage 或 ElMessageBox 了
        // 我們只要留下這個 catch，讓它能順利走到 finally 去關閉 loading 就好
        console.error('Form Submit Error:', error)
      } finally {
        isSubmitting.value = false // 解除 Loading 狀態，讓使用者可以再次點擊
      }
    }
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
    :loading="isSubmitting"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    width="600px"
    :close-on-press-escape="false"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleDialogClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top" class="pr-2">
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
        class="p-4 bg-gray-50 dark:bg-zinc-700/30 rounded-xl mb-6 border border-gray-100 dark:border-zinc-700 mt-4"
      >
        <h4 class="text-xs font-bold text-gray-400 uppercase mb-3 tracking-wider">Serving Size</h4>
        <div class="grid grid-cols-3 gap-3">
          <el-form-item label="數量" prop="serving_amount" class="col-span-1">
            <el-input-number
              v-model="formData.serving_amount"
              :min="0.1"
              :precision="1"
              :controls="false"
              class="w-full!"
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
          <el-input-number v-model="formData.calories" :min="0" class="w-full!" size="large" />
        </el-form-item>

        <div class="grid grid-cols-3 gap-3">
          <el-form-item label="蛋白質 (P)" prop="protein">
            <el-input-number
              v-model="formData.protein"
              :min="0"
              :precision="1"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <el-form-item label="脂肪 (F)" prop="fat">
            <el-input-number
              v-model="formData.fat"
              :min="0"
              :precision="1"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <el-form-item label="碳水 (C)" prop="carbohydrates">
            <el-input-number
              v-model="formData.carbohydrates"
              :min="0"
              :precision="1"
              :controls="false"
              class="w-full!"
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
          <el-icon :class="{ 'rotate-180': showAdvanced }" class="transition-transform">
            <i-ep-arrow-down />
          </el-icon>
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
              class="w-full!"
            />
          </el-form-item>
          <el-form-item label="膳食纖維 (Fiber)">
            <el-input-number
              v-model="formData.fiber"
              :min="0"
              :precision="1"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <el-form-item label="鈉 (Sodium - mg)">
            <el-input-number
              v-model="formData.sodium"
              :min="0"
              :precision="0"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <div class="col-span-2 border-t my-1"></div>
          <el-form-item label="飽和脂肪">
            <el-input-number
              v-model="formData.saturated_fat"
              :min="0"
              :precision="1"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
          <el-form-item label="反式脂肪">
            <el-input-number
              v-model="formData.trans_fat"
              :min="0"
              :precision="1"
              :controls="false"
              class="w-full!"
            />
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
