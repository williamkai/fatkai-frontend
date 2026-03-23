<script setup lang="ts">
import { fileAPI } from '@/features/file/api'
import Vditor from 'vditor'
import 'vditor/dist/index.css'

const props = defineProps<{
  modelValue: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const vditorRef = ref<HTMLDivElement | null>(null)
const vditorInstance = ref<Vditor | null>(null)
const baseURL = import.meta.env.VITE_API_BASE_URL || ''

const initVditor = () => {
  if (!vditorRef.value) return

  vditorInstance.value = new Vditor(vditorRef.value, {
    height: 500,
    mode: 'ir',
    value: props.modelValue,
    cache: { enable: false },
    input: (val) => {
      emit('update:modelValue', val)
    },
    upload: {
      accept: 'image/jpeg, image/png, image/gif, image/webp',
      handler: (async (files: File[]): Promise<string | null> => {
        const file = files[0]
        if (!file) return '沒有讀取到檔案'

        try {
          const res = await fileAPI.upload(file, 'note')

          if (res.result && res.data) {
            const rawUrl = res.data.url
            const fullUrl = rawUrl.startsWith('http') ? rawUrl : `${baseURL}${rawUrl}`
            const imageMarkdown = `![${file.name}](${fullUrl})\n`

            vditorInstance.value?.insertValue(imageMarkdown)
            ElMessage.success('圖片上傳成功')
            return null
          } else {
            const msg = res.message || '上傳失敗'
            ElMessage.error(msg)
            return msg
          }
        } catch (error) {
          console.error('上傳發生錯誤:', error)
          ElMessage.error('圖片上傳發生未預期錯誤')
          return '上傳發生未預期錯誤'
        }
      }) as (files: File[]) => string | Promise<string> | Promise<null> | null,
    },
    theme: document.documentElement.classList.contains('dark') ? 'dark' : 'classic',
    after: () => {
      if (props.modelValue && vditorInstance.value) {
        vditorInstance.value.setValue(props.modelValue)
      }
    },
  })
}

onMounted(() => {
  nextTick(() => {
    initVditor()
  })
})

onBeforeUnmount(() => {
  if (vditorInstance.value) {
    try {
      vditorInstance.value.destroy()
      vditorInstance.value = null
    } catch (e) {
      console.warn('Vditor destroy failed:', e)
    }
  }
})

watch(
  () => props.modelValue,
  (newVal) => {
    if (vditorInstance.value && newVal !== vditorInstance.value.getValue()) {
      vditorInstance.value.setValue(newVal)
    }
  },
)
</script>

<template>
  <div class="vditor-wrapper">
    <div ref="vditorRef" class="w-full"></div>
  </div>
</template>

<style scoped>
.vditor-wrapper :deep(.vditor) {
  border: 1px solid var(--el-border-color);
  border-radius: 1rem;
  overflow: hidden;
  background-color: transparent;
}

.dark :deep(.vditor) {
  --panel-background-color: #18181b;
  --toolbar-background-color: #18181b;
}
</style>
