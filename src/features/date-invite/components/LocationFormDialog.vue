<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import type { CreateLocationData, Location, UpdateLocationData } from '../types'

const props = defineProps<{
  modelValue: boolean
  editItem?: Location | null
  loading?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: CreateLocationData | UpdateLocationData, id?: number): void
}>()

const formRef = ref<FormInstance>()
const isEditMode = computed(() => !!props.editItem)

interface FormState {
  name: string
  address: string
  note: string
  map_url: string
  image_url: string
}

const defaultForm = (): FormState => ({
  name: '',
  address: '',
  note: '',
  map_url: '',
  image_url: '',
})

const formData = reactive<FormState>(defaultForm())

const rules: FormRules = {
  name: [{ required: true, message: '請輸入地點名稱', trigger: 'blur' }],
}

const resetForm = (): void => {
  Object.assign(formData, defaultForm())
  formRef.value?.clearValidate()
}

watch(
  () => props.editItem,
  (item) => {
    if (item) {
      formData.name = item.name
      formData.address = item.address ?? ''
      formData.note = item.note ?? ''
      formData.map_url = item.map_url ?? ''
      formData.image_url = item.image_url ?? ''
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
    const data = {
      name: formData.name,
      address: formData.address || null,
      note: formData.note || null,
      map_url: formData.map_url || null,
      image_url: formData.image_url || null,
    }
    if (isEditMode.value && props.editItem) {
      emit('submit', data, props.editItem.id)
    } else {
      emit('submit', data)
    }
  })
}

const handleClose = (): void => {
  if (!props.editItem) resetForm()
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="isEditMode ? '編輯地點' : '新增地點'"
    :confirm-text="isEditMode ? '儲存變更' : '確認新增'"
    :loading="loading"
    width="480px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @close="handleClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-position="top">
      <el-form-item label="地點名稱" prop="name">
        <el-input v-model="formData.name" placeholder="例如：貓空纜車站" maxlength="100" />
      </el-form-item>

      <el-form-item label="地址（選填）">
        <el-input v-model="formData.address" placeholder="地址" maxlength="255" />
      </el-form-item>

      <el-form-item label="圖片網址（選填）">
        <el-input
          v-model="formData.image_url"
          placeholder="貼上圖片連結（例如手機相簿的分享連結）"
          maxlength="2048"
        />
        <img
          v-if="formData.image_url"
          :src="formData.image_url"
          alt=""
          class="mt-2 h-24 w-24 rounded-lg object-cover border border-gray-200 dark:border-zinc-700"
        />
      </el-form-item>

      <el-form-item label="地圖連結（選填）">
        <el-input
          v-model="formData.map_url"
          placeholder="Google Maps 分享網址，點擊可開新分頁"
          maxlength="2048"
        />
      </el-form-item>

      <el-form-item label="備註（選填）">
        <el-input v-model="formData.note" type="textarea" :rows="3" placeholder="備註" />
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
