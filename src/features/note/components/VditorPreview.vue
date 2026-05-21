<script setup lang="ts">
import Vditor from 'vditor'
import 'vditor/dist/index.css'
import { useNoteReaderStore } from '@/stores/noteReader'
import { useThemeStore } from '@/stores/theme'
import { NOTE_CONTENT_LINE_HEIGHT } from '../constants/note-reader-font'
import { getVditorCodeHighlightStyle } from '../constants/vditor-highlight-theme'

const props = defineProps<{
  content: string
}>()

const previewRef = ref<HTMLDivElement | null>(null)
const themeStore = useThemeStore()
const noteReaderStore = useNoteReaderStore()

const contentStyle = computed(() => ({
  '--note-content-font-size': noteReaderStore.contentFontSize,
  fontSize: 'var(--note-content-font-size)',
  lineHeight: NOTE_CONTENT_LINE_HEIGHT,
}))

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
  <div ref="previewRef" class="markdown-body custom-viewer" :style="contentStyle"></div>
</template>

<style scoped>
.markdown-body {
  background: transparent !important;
  color: inherit !important;
}

.custom-viewer :deep(.vditor-reset) {
  font-size: var(--note-content-font-size, 1.15rem);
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

/* 表格內圖片：尊重 width 屬性，過寬時不撐破欄位 */
.custom-viewer :deep(table img) {
  height: auto;
  max-width: 100%;
  display: block;
  margin: 0 auto;
}

.custom-viewer :deep(img[width]) {
  height: auto;
  max-width: 100%;
}
</style>
