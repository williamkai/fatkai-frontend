<script setup lang="ts">
import { useNoteReaderStore } from '../stores/noteReader'
import { useThemeStore } from '@/stores/theme'
import Vditor from 'vditor'
import 'vditor/dist/index.css'
import { useNoteUpload } from '../composables/useNoteUpload'
import { NOTE_CONTENT_LINE_HEIGHT } from '../constants/noteReaderFont'
import { VDITOR_ASSET_CDN, VDITOR_EMOJI_PATH } from '../constants/vditorAssets'
import { disableExternalDiagramBlocks } from '../utils/disableMermaidBlocks'
import { getVditorCodeHighlightStyle } from '../constants/vditorHighlightTheme'

/** 與 Vditor 預設工具列一致，但移除內建全螢幕（避免與版面／z-index 衝突） */
type VditorCtorOptions = NonNullable<ConstructorParameters<typeof Vditor>[1]>

const VDITOR_TOOLBAR_BASE: NonNullable<VditorCtorOptions['toolbar']> = [
  'emoji',
  'headings',
  'bold',
  'italic',
  'strike',
  'link',
  '|',
  'list',
  'ordered-list',
  'check',
  'outdent',
  'indent',
  '|',
  'quote',
  'line',
  'code',
  'inline-code',
  'insert-before',
  'insert-after',
  '|',
  'upload',
  'record',
  'table',
  '|',
  'undo',
  'redo',
  '|',
  'edit-mode',
  {
    name: 'more',
    toolbar: [
      'both',
      'code-theme',
      'content-theme',
      'export',
      'outline',
      'preview',
      'devtools',
      'info',
      'help',
    ],
  },
]

/**
 * Vditor 3.11.2+ 在切換編輯模式時仍會呼叫此回呼；未提供會拋「is not a function」。
 * 空實作僅避免執行期錯誤，不自訂 WYSIWYG 浮動工具列。
 */
const noopCustomWysiwygToolbar: NonNullable<VditorCtorOptions['customWysiwygToolbar']> = () => {}

const MIN_EDITOR_HEIGHT = 500
const MAX_EDITOR_HEIGHT = 5000
const DEFAULT_EDITOR_HEIGHT = 1000

const props = withDefaults(
  defineProps<{
    modelValue: string
    /** 初始編輯區高度（px），範圍 500～5000 */
    initialEditorHeight?: number
  }>(),
  {
    initialEditorHeight: DEFAULT_EDITOR_HEIGHT,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'upload-pending-change', isPending: boolean): void
}>()

function clampEditorHeight(px: number): number {
  if (!Number.isFinite(px)) return DEFAULT_EDITOR_HEIGHT
  return Math.max(MIN_EDITOR_HEIGHT, Math.min(px, MAX_EDITOR_HEIGHT))
}

const vditorRef = ref<HTMLDivElement | null>(null)
const vditorInstance = ref<Vditor | null>(null)
const isMounted = ref(false)
const isVditorReady = ref(false)
const isLoadFailed = ref(false)
/** Vditor 靜態資源（CDN）載入逾時：after 一直沒觸發時顯示失敗與重試 */
const VDITOR_READY_TIMEOUT_MS = 20_000
let readyTimer: ReturnType<typeof setTimeout> | null = null
/** 每次 initVditor 遞增；retryInit 後舊實例晚到的 after 靠它辨識自己已過期，不能動到新實例 */
let initGeneration = 0

const clearReadyTimer = (): void => {
  if (readyTimer) clearTimeout(readyTimer)
  readyTimer = null
}

const destroyInstance = (): void => {
  const inst = vditorInstance.value
  if (!inst) return
  try {
    inst.destroy()
  } catch (e) {
    console.warn('Vditor destroy failed:', e)
  } finally {
    vditorInstance.value = null
  }
}
const editorHeight = ref(clampEditorHeight(props.initialEditorHeight))
const pendingUploadCount = ref(0)

const themeStore = useThemeStore()
const noteReaderStore = useNoteReaderStore()
const { uploadImage, canUploadImages } = useNoteUpload()

const vditorToolbar = computed((): NonNullable<VditorCtorOptions['toolbar']> => {
  if (canUploadImages.value) return VDITOR_TOOLBAR_BASE

  return VDITOR_TOOLBAR_BASE.filter((item) => item !== 'upload')
})

const contentStyle = computed(() => ({
  '--note-content-font-size': noteReaderStore.contentFontSize,
}))

/** 依全站明暗套用 Vditor 編輯器主題（程式碼區塊 hljs 見 constants/vditorHighlightTheme） */
const applyVditorTheme = (): void => {
  const inst = vditorInstance.value
  if (!inst) return

  const isDark = themeStore.isDark
  const codeStyle = getVditorCodeHighlightStyle(isDark)

  inst.setTheme(isDark ? 'dark' : 'classic', isDark ? 'dark' : 'light', codeStyle)
}

const applyEditorHeightToVditor = (): void => {
  const inst = vditorInstance.value
  if (!inst) return

  inst.vditor.element.style.height = `${editorHeight.value}px`
}

const updateUploadPendingState = (change: 1 | -1): void => {
  pendingUploadCount.value = Math.max(0, pendingUploadCount.value + change)
  emit('upload-pending-change', pendingUploadCount.value > 0)
}

const handleImageUpload = async (files: File[]): Promise<string | null> => {
  const file = files[0]

  if (!file) {
    return '沒有讀取到檔案'
  }

  updateUploadPendingState(1)
  try {
    const { markdown, error } = await uploadImage(file)

    if (markdown) {
      /*
       * markdown 是 Markdown 內容，必須使用 insertMD。
       * 不可使用 insertValue，避免字串經 HTML template 路徑解析，
       * 使惡意檔名中的 HTML 被建立成真實 DOM。
       */
      vditorInstance.value?.insertMD(markdown)
      return null
    }

    return error
  } finally {
    // Markdown 已插入（或上傳失敗）後才解除儲存／返回鎖，避免 Note payload 漏掉圖片。
    updateUploadPendingState(-1)
  }
}

const initVditor = (): void => {
  if (!isMounted.value || !vditorRef.value) return

  const generation = (initGeneration += 1)
  isLoadFailed.value = false
  clearReadyTimer()
  readyTimer = setTimeout(() => {
    readyTimer = null
    if (!isVditorReady.value && isMounted.value) isLoadFailed.value = true
  }, VDITOR_READY_TIMEOUT_MS)

  vditorInstance.value = new Vditor(vditorRef.value, {
    cdn: VDITOR_ASSET_CDN,
    height: editorHeight.value,
    hint: {
      emojiPath: VDITOR_EMOJI_PATH,
    },
    toolbar: vditorToolbar.value,
    mode: 'ir',
    customWysiwygToolbar: noopCustomWysiwygToolbar,
    value: props.modelValue,
    cache: {
      enable: false,
    },
    input: (val) => {
      emit('update:modelValue', val)
    },
    upload: {
      accept: 'image/jpeg, image/png, image/gif, image/webp, image/avif',
      multiple: false,
      handler: handleImageUpload as (
        files: File[],
      ) => string | Promise<string> | Promise<null> | null,
    },
    preview: {
      transform: disableExternalDiagramBlocks,
      hljs: {
        style: getVditorCodeHighlightStyle(themeStore.isDark),
        lineNumber: true,
      },
    },
    theme: themeStore.isDark ? 'dark' : 'classic',
    after: () => {
      // 已被 retryInit 取代的舊實例：不可清掉新實例的逾時計時器，也不可把新實例標成 ready
      if (generation !== initGeneration) return
      clearReadyTimer()
      // 初始化完成前元件就已卸載：此時才能安全 destroy（半初始化狀態 destroy 會殘留）
      if (!isMounted.value) {
        destroyInstance()
        return
      }
      isLoadFailed.value = false
      isVditorReady.value = true
      applyEditorHeightToVditor()
      applyVditorTheme()
    },
  })
}

onMounted(() => {
  isMounted.value = true
  editorHeight.value = clampEditorHeight(editorHeight.value)

  nextTick(() => {
    initVditor()
  })
})

onBeforeUnmount(() => {
  isMounted.value = false
  clearReadyTimer()

  // 尚未 ready 的實例交給 after 回呼在完成後銷毀
  if (isVditorReady.value) destroyInstance()
})

const retryInit = (): void => {
  destroyInstance()
  isVditorReady.value = false
  vditorRef.value?.replaceChildren()
  initVditor()
}

watch(
  () => props.modelValue,
  (newVal) => {
    if (!isVditorReady.value || !vditorInstance.value) return

    if (newVal !== vditorInstance.value.getValue()) {
      vditorInstance.value.setValue(newVal)
    }
  },
)

watch(editorHeight, () => {
  applyEditorHeightToVditor()
})

watch(
  () => themeStore.isDark,
  () => {
    applyVditorTheme()
  },
  {
    flush: 'post',
  },
)
</script>

<template>
  <div class="vditor-wrapper" :style="contentStyle">
    <el-alert v-if="!canUploadImages" type="warning" show-icon :closable="false" class="mb-3!">
      <template #title>貼圖需檔案模組</template>

      <p class="text-sm leading-relaxed m-0">
        目前可編輯文字筆記；內文上傳或貼上圖片需另開通
        <strong>檔案模組（FILES）</strong>。說明見
        <RouterLink
          to="/guide/file"
          class="text-indigo-600 dark:text-indigo-400 underline underline-offset-2"
        >
          檔案模組導覽
        </RouterLink>
        ，或至帳戶設定的模組廣場申請。
      </p>
    </el-alert>

    <div class="editor-controls-row">
      <NoteFontSizeControl />

      <div class="editor-height-row">
        <span class="editor-height-label">編輯區高度</span>

        <el-slider
          v-model="editorHeight"
          aria-label="編輯區高度"
          :min="MIN_EDITOR_HEIGHT"
          :max="MAX_EDITOR_HEIGHT"
          :step="50"
          show-tooltip
          :format-tooltip="(v: number) => `${v}px`"
          class="editor-height-slider"
        />
      </div>
    </div>

    <el-alert v-if="isLoadFailed" type="error" :closable="false" class="mb-2">
      <template #title>編輯器載入失敗，請檢查網路後重試</template>
      <el-button data-test="vditor-retry" size="small" @click="retryInit">重新載入編輯器</el-button>
    </el-alert>

    <div ref="vditorRef" class="w-full"></div>
  </div>
</template>

<style scoped>
.editor-controls-row {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

@media (min-width: 768px) {
  .editor-controls-row {
    flex-direction: row;
    align-items: center;
  }

  .editor-controls-row > * {
    flex: 1;
    min-width: 0;
  }
}

.vditor-wrapper :deep(.vditor-ir pre.vditor-reset) {
  font-size: var(--note-content-font-size, 1.15rem);
  line-height: v-bind(NOTE_CONTENT_LINE_HEIGHT);
}

.editor-height-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0 0.25rem;
}

.editor-height-label {
  flex-shrink: 0;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.editor-height-slider {
  flex: 1;
  min-width: 0;
}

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

/* 表格內圖片：與 VditorPreview 一致，尊重 HTML width 屬性 */
.vditor-wrapper :deep(.vditor-reset table img) {
  height: auto;
  max-width: 100%;
  display: block;
  margin: 0 auto;
}

.vditor-wrapper :deep(.vditor-reset img[width]) {
  height: auto;
  max-width: 100%;
}
</style>
