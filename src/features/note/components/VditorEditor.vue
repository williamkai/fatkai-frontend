<script setup lang="ts">
import Vditor from 'vditor'
import 'vditor/dist/index.css'
import { useThemeStore } from '@/stores/theme'
import { getVditorCodeHighlightStyle } from '../constants/vditor-highlight-theme'
import { useNoteUpload } from '../composables/useNoteUpload'

/** 與 Vditor 預設工具列一致，但移除內建全螢幕（避免與版面／z-index 衝突） */
type VditorCtorOptions = NonNullable<ConstructorParameters<typeof Vditor>[1]>
const VDITOR_TOOLBAR: NonNullable<VditorCtorOptions['toolbar']> = [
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

const props = withDefaults(
  defineProps<{
    modelValue: string
    /** 初始編輯區高度（px） */
    initialEditorHeight?: number
  }>(),
  { initialEditorHeight: 500 },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const MIN_EDITOR_HEIGHT = 320
/** 頂欄、標題等預留空間（約略），避免編輯區撐破視窗 */
const VIEWPORT_HEIGHT_RESERVE = 220

const vditorRef = ref<HTMLDivElement | null>(null)
const vditorInstance = ref<Vditor | null>(null)
const isMounted = ref(false)
const editorHeight = ref(Math.max(MIN_EDITOR_HEIGHT, Math.min(props.initialEditorHeight, 1200)))
const sliderMax = ref(900)
const themeStore = useThemeStore()
const { uploadImage } = useNoteUpload()

/** 依全站明暗套用 Vditor 編輯器主題（程式碼區塊 hljs 見 constants/vditor-highlight-theme） */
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

const updateSliderMaxFromViewport = (): void => {
  if (typeof window === 'undefined') return
  const cap = Math.max(MIN_EDITOR_HEIGHT, window.innerHeight - VIEWPORT_HEIGHT_RESERVE)
  sliderMax.value = Math.min(900, cap)
  if (editorHeight.value > sliderMax.value) {
    editorHeight.value = sliderMax.value
  }
}

const initVditor = () => {
  if (!isMounted.value || !vditorRef.value) return

  vditorInstance.value = new Vditor(vditorRef.value, {
    height: editorHeight.value,
    toolbar: VDITOR_TOOLBAR,
    mode: 'ir',
    customWysiwygToolbar: noopCustomWysiwygToolbar,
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
    preview: {
      hljs: {
        style: getVditorCodeHighlightStyle(themeStore.isDark),
        lineNumber: true,
      },
    },
    theme: themeStore.isDark ? 'dark' : 'classic',
    after: () => {
      if (props.modelValue && vditorInstance.value) {
        vditorInstance.value.setValue(props.modelValue)
      }
      applyEditorHeightToVditor()
      applyVditorTheme()
    },
  })
}

onMounted(() => {
  isMounted.value = true
  updateSliderMaxFromViewport()
  window.addEventListener('resize', updateSliderMaxFromViewport)
  nextTick(() => {
    initVditor()
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateSliderMaxFromViewport)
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

watch(editorHeight, () => {
  applyEditorHeightToVditor()
})

watch(
  () => themeStore.isDark,
  () => {
    applyVditorTheme()
  },
  { flush: 'post' },
)
</script>

<template>
  <div class="vditor-wrapper">
    <div class="editor-height-row">
      <span class="editor-height-label">編輯區高度</span>
      <el-slider
        v-model="editorHeight"
        :min="MIN_EDITOR_HEIGHT"
        :max="sliderMax"
        :step="20"
        show-tooltip
        :format-tooltip="(v: number) => `${v}px`"
        class="editor-height-slider"
      />
    </div>
    <div ref="vditorRef" class="w-full"></div>
  </div>
</template>

<style scoped>
.editor-height-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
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
</style>
