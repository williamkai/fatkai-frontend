<script setup lang="ts">
import {
  formatNoteFontSizeTooltip,
  NOTE_FONT_SIZE_REM_MAX,
  NOTE_FONT_SIZE_REM_MIN,
  NOTE_FONT_SIZE_REM_STEP,
} from '../constants/noteReaderFont'
import { useNoteReaderStore } from '../stores/noteReader'

withDefaults(
  defineProps<{
    /** 側欄用較緊湊排版 */
    compact?: boolean
  }>(),
  { compact: false },
)

const noteReaderStore = useNoteReaderStore()

const fontSizeRemModel = computed({
  get: (): number => noteReaderStore.fontSizeRem,
  set: (rem: number) => noteReaderStore.setFontSizeRem(rem),
})
</script>

<template>
  <div class="note-font-size-row" :class="{ 'note-font-size-row--compact': compact }">
    <span class="note-font-size-label">字級</span>
    <el-slider
      v-model="fontSizeRemModel"
      aria-label="筆記字級"
      :min="NOTE_FONT_SIZE_REM_MIN"
      :max="NOTE_FONT_SIZE_REM_MAX"
      :step="NOTE_FONT_SIZE_REM_STEP"
      show-tooltip
      :format-tooltip="formatNoteFontSizeTooltip"
      class="note-font-size-slider"
    />
  </div>
</template>

<style scoped>
.note-font-size-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0 0.25rem;
}

.note-font-size-row--compact .note-font-size-label {
  font-size: 0.6875rem;
}

.note-font-size-label {
  flex-shrink: 0;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.note-font-size-slider {
  flex: 1;
  min-width: 0;
}
</style>
