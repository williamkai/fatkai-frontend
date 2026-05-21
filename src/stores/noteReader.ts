import {
  clampNoteFontSizeRem,
  formatNoteFontSizeRem,
  NOTE_FONT_SIZE_REM_DEFAULT,
  resolveNoteFontSizeRem,
} from '@/features/note/constants/note-reader-font'
import type { PiniaPluginContext } from 'pinia'

export const useNoteReaderStore = defineStore(
  'noteReader',
  () => {
    const fontSizeRem = ref<number>(NOTE_FONT_SIZE_REM_DEFAULT)

    const contentFontSize = computed(() => formatNoteFontSizeRem(fontSizeRem.value))

    function setFontSizeRem(rem: number): void {
      fontSizeRem.value = clampNoteFontSizeRem(rem)
    }

    return {
      fontSizeRem,
      contentFontSize,
      setFontSizeRem,
    }
  },
  {
    persist: {
      afterHydrate: (ctx: PiniaPluginContext) => {
        const store = ctx.store as ReturnType<typeof useNoteReaderStore>
        const raw = store.$state as {
          fontSizeRem?: unknown
          fontSizeKey?: unknown
        }
        store.setFontSizeRem(resolveNoteFontSizeRem(raw))
        if ('fontSizeKey' in raw) {
          delete (raw as { fontSizeKey?: unknown }).fontSizeKey
        }
      },
    },
  },
)
