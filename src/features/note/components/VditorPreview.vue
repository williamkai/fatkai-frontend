<script setup lang="ts">
import Vditor from 'vditor'
import type { NotePreviewHeadings } from '../types/notePreview'
import 'vditor/dist/index.css'
import { useNoteReaderStore } from '../stores/noteReader'
import { useThemeStore } from '@/stores/theme'
import { NOTE_CONTENT_LINE_HEIGHT } from '../constants/noteReaderFont'
import { VDITOR_ASSET_CDN, VDITOR_EMOJI_PATH } from '../constants/vditorAssets'
import { getVditorCodeHighlightStyle } from '../constants/vditorHighlightTheme'
import { disableExternalDiagramBlocks } from '../utils/disableMermaidBlocks'

const props = defineProps<{
  content: string
}>()

const emit = defineEmits<{ 'headings-ready': [headings: NotePreviewHeadings] }>()
let renderedHeadings: HTMLElement[] = []
const scrollToHeading = (index: number): void => {
  const target = renderedHeadings[index]
  if (!target) return
  window.scrollTo({
    top: target.getBoundingClientRect().top + window.scrollY - 100,
    behavior: 'smooth',
  })
}
const publishHeadings = (root: HTMLElement | null): void => {
  renderedHeadings = root
    ? Array.from(root.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6'))
    : []
  emit('headings-ready', {
    items: renderedHeadings.map((heading) => ({
      level: Number(heading.tagName.slice(1)),
      text: heading.textContent?.trim() ?? '',
    })),
    scrollToHeading,
  })
}

const previewRef = ref<HTMLDivElement | null>(null)
const themeStore = useThemeStore()
const noteReaderStore = useNoteReaderStore()
const previewLoadError = ref<string | null>(null)
const isPreviewRendering = ref(false)
const guard = useAsyncGuard()

const contentStyle = computed(() => ({
  '--note-content-font-size': noteReaderStore.contentFontSize,
  fontSize: 'var(--note-content-font-size)',
  lineHeight: NOTE_CONTENT_LINE_HEIGHT,
}))

const renderPreview = async (): Promise<void> => {
  const host = previewRef.value

  if (!host) return

  previewLoadError.value = null
  host.replaceChildren()
  publishHeadings(null)
  if (!props.content) {
    isPreviewRendering.value = false
    return
  }

  const renderTarget = document.createElement('div')
  host.append(renderTarget)
  isPreviewRendering.value = true

  // previewRef.value === host 是 Vditor 特有的 DOM 節點身分檢查（template 重新渲染可能換掉
  // 底層元素），useAsyncGuard 只負責「還是最新一次且元件尚未卸載」，兩者都要判斷才算「這次
  // 仍然有效」；finally 統一收尾，不管走 try 還是 catch 都要能正確重置 isPreviewRendering。
  let stale = false
  try {
    const result = await guard.run(() =>
      Vditor.preview(renderTarget, props.content, {
        cdn: VDITOR_ASSET_CDN,
        emojiPath: VDITOR_EMOJI_PATH,
        // Mermaid 的 loose 允許點擊腳本；PlantUML 會外送原文；ECharts option 會被當 JS 執行，因此均以程式碼顯示
        transform: disableExternalDiagramBlocks,
        // 顯式開啟 HTML 淨化（vditor 預設亦為 true，見其 constants.ts MARKDOWN_OPTIONS），避免日後預設變動
        markdown: { sanitize: true },
        mode: themeStore.isDark ? 'dark' : 'light',
        theme: {
          current: themeStore.isDark ? 'dark' : 'light',
        },
        hljs: {
          style: getVditorCodeHighlightStyle(themeStore.isDark),
          lineNumber: true,
        },
      }),
    )
    stale = !result.ok || previewRef.value !== host
    if (!stale) publishHeadings(renderTarget)
  } catch (error) {
    stale = previewRef.value !== host
    if (!stale) {
      console.warn('[Vditor preview]', error)
      previewLoadError.value = '筆記預覽載入失敗，已改為顯示原始 Markdown。'
    }
  } finally {
    if (stale) {
      renderTarget.remove()
    } else {
      isPreviewRendering.value = false
    }
  }
}

const retryPreview = (): void => {
  void renderPreview()
}

onMounted(() => {
  void renderPreview()
})

watch(
  () => [props.content, themeStore.isDark],
  () => {
    void renderPreview()
  },
)
</script>

<template>
  <div class="markdown-body custom-viewer" :style="contentStyle" :aria-busy="isPreviewRendering">
    <div v-show="!previewLoadError" ref="previewRef"></div>

    <section
      v-if="previewLoadError"
      class="rounded-xl border border-amber-500/50 bg-amber-50 p-4 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100"
      role="alert"
    >
      <p>{{ previewLoadError }}</p>
      <button
        type="button"
        class="mt-3 min-h-11 rounded-lg border border-amber-600 px-4 py-2 font-bold transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-400 dark:hover:bg-amber-900/30"
        :disabled="isPreviewRendering"
        @click="retryPreview"
      >
        重新嘗試預覽
      </button>
      <pre
        class="mt-4 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black/5 p-3 text-sm dark:bg-white/10"
        >{{ props.content }}</pre
      >
    </section>
  </div>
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
