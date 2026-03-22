<script setup lang="ts">
import { fileAPI } from '@/api/file'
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

// 初始化編輯器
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

            // 確保實例還在才插入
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
    // 這裡建議加上主題連動，避免編輯器顏色不對
    theme: document.documentElement.classList.contains('dark') ? 'dark' : 'classic',
    // 延遲初始化完成後的處理
    after: () => {
      // 確保初始值正確載入
      if (props.modelValue && vditorInstance.value) {
        vditorInstance.value.setValue(props.modelValue)
      }
    },
  })
}

onMounted(() => {
  // 💡 關鍵 1：稍微延遲初始化，避開 Vue 的初次渲染繁忙期
  nextTick(() => {
    initVditor()
  })
})

onBeforeUnmount(() => {
  // 💡 關鍵 2：防禦性銷毀。先檢查實例是否存在，且包在 try-catch 裡
  // 避免 Vditor 內部的 destroy() 報錯導致 Vue 組件崩潰
  if (vditorInstance.value) {
    try {
      vditorInstance.value.destroy()
      vditorInstance.value = null
    } catch (e) {
      console.warn('Vditor destroy failed:', e)
    }
  }
})

// 外部資料同步
watch(
  () => props.modelValue,
  (newVal) => {
    // 💡 關鍵 3：只有當實例已就緒且內容真的不同時才更新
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

/* 讓編輯器更適應深色模式 */
.dark :deep(.vditor) {
  --panel-background-color: #18181b;
  --toolbar-background-color: #18181b;
}
</style>
