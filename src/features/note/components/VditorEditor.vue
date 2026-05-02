<script setup lang="ts">
import Vditor from 'vditor'
import 'vditor/dist/index.css'
import { useNoteUpload } from '../composables/useNoteUpload'

const props = defineProps<{
  modelValue: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const vditorRef = ref<HTMLDivElement | null>(null)
const vditorInstance = ref<Vditor | null>(null)
const isMounted = ref(false)
const { uploadImage } = useNoteUpload()

const initVditor = () => {
  if (!isMounted.value || !vditorRef.value) return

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
        const { markdown, error } = await uploadImage(file)
        if (markdown) {
          vditorInstance.value?.insertValue(markdown)
          return null
        }
        return error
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
  isMounted.value = true
  nextTick(() => {
    initVditor()
  })
})

onBeforeUnmount(() => {
  isMounted.value = false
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
