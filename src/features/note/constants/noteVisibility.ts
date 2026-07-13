import type { NoteVisibility } from '../types'

export interface NoteVisibilityOption {
  value: NoteVisibility
  label: string
}

export const NOTE_VISIBILITY_OPTIONS: NoteVisibilityOption[] = [
  { value: 'private', label: '私人' },
  { value: 'public', label: '公開' },
]
