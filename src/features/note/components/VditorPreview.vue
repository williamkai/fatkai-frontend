<script setup lang="ts">
import Vditor from 'vditor'
import 'vditor/dist/index.css'
import { useThemeStore } from '@/stores/theme'
import { getVditorCodeHighlightStyle } from '../constants/vditor-highlight-theme'

const props = defineProps<{
  content: string
}>()

const previewRef = ref<HTMLDivElement | null>(null)
const themeStore = useThemeStore()

const renderPreview = async () => {
  if (!previewRef.value || !props.content) return

  await Vditor.preview(previewRef.value, props.content, {
    mode: themeStore.isDark ? 'dark' : 'light',
    theme: {
      current: themeStore.isDark ? 'dark' : 'light',
    },
    hljs: {
      style: getVditorCodeHighlightStyle(themeStore.isDark),
      lineNumber: true,
    },
  })
}

onMounted(renderPreview)

watch(
  () => [props.content, themeStore.isDark],
  () => renderPreview(),
  { deep: true },
)
</script>

<template>
  <div ref="previewRef" class="markdown-body custom-viewer"></div>
</template>

<style scoped>
.markdown-body {
  background: transparent !important;
  color: inherit !important;
  font-size: 1.15rem;
  line-height: 1.85;
}

.custom-viewer :deep(h1),
.custom-viewer :deep(h2) {
  border-bottom: 2px solid var(--el-color-indigo-light-9);
  padding-bottom: 0.5rem;
  margin-top: 2.5rem;
  font-weight: 800;
}

.dark .custom-viewer :deep(h1),
.dark .custom-viewer :deep(h2) {
  border-bottom: 2px solid #27272a;
}
</style>
