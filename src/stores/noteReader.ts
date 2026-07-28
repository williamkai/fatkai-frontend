import {
  clampNoteFontSizeRem,
  formatNoteFontSizeRem,
  NOTE_FONT_SIZE_REM_DEFAULT,
  resolveNoteFontSizeRem,
} from '@/features/note/constants/noteReaderFont'
import type { Serializer } from 'pinia-plugin-persistedstate'

const noteReaderSerializer: Serializer = {
  serialize: (state): string => JSON.stringify(state),
  deserialize: (data) => {
    const parsed: unknown = JSON.parse(data)
    const state =
      typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed : {}
    return {
      fontSizeRem: resolveNoteFontSizeRem(state),
    }
  },
}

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
      pick: ['fontSizeRem'],
      serializer: noteReaderSerializer,
    },
  },
)
