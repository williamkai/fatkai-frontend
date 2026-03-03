<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import Vditor from 'vditor'
import 'vditor/dist/index.css'
import { fileAPI } from '@/api/file'
import { ElMessage } from 'element-plus'

const props = defineProps<{
  modelValue: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const vditorRef = ref<HTMLElement | null>(null)
const vditorInstance = ref<Vditor | null>(null)
const baseURL = import.meta.env.VITE_API_BASE_URL || ''
onMounted(() => {
  vditorInstance.value = new Vditor(vditorRef.value!, {
    height: 500,
    mode: 'ir', // 預設使用 'ir' (即時渲染模式，類似 Notion)
    value: props.modelValue,
    cache: { enable: false }, // 關閉本機快取，完全由 Vue 狀態控制
    input: (val) => {
      emit('update:modelValue', val)
    },

    upload: {
      accept: 'image/jpeg, image/png, image/gif, image/webp',
      // 在 async (files: File[]) => { ... } 後面加上 as any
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
            ElMessage.error(res.message || '上傳失敗')
            return res.message || '上傳失敗'
          }
        } catch (error) {
          console.error('上傳發生錯誤', error)
          ElMessage.error('圖片上傳發生未預期錯誤')
          return '上傳發生未預期錯誤'
        }
      }) as (files: File[]) => string | Promise<string> | Promise<null> | null,
    },
  })
})

onBeforeUnmount(() => {
  vditorInstance.value?.destroy()
})

// 外部傳入的值改變時 (例如點擊編輯舊筆記)，同步更新編輯器畫面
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
  <div ref="vditorRef" class="w-full"></div>
</template>

<style scoped>
/* 隱藏 Vditor 預設的 border，由外層卡片控制即可 */
:deep(.vditor) {
  border: 1px solid var(--border-color);
  border-radius: 0.75rem;
}
</style>
