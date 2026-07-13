import type { ComputedRef, Ref } from 'vue'

import type { NoteVisibility } from '../types'
import { useNote } from './useNote'

export interface NoteEditFormState {
  title: string
  content: string
  tags: string
  visibility: NoteVisibility
}

export interface UseNoteEditFlowReturn {
  isEditMode: ComputedRef<boolean>
  isLoading: Ref<boolean>
  isSaving: Ref<boolean>
  form: NoteEditFormState
  handleSave: () => Promise<void>
  goBack: () => void
}

export function useNoteEditFlow(): UseNoteEditFlowReturn {
  const route = useRoute()
  const router = useRouter()
  const noteId = route.params.id ? Number(route.params.id) : null
  const isEditMode = computed(() => !!noteId)

  const { isLoading, isSaving, getNote, createNote, updateNote } = useNote()

  const form = reactive<NoteEditFormState>({
    title: '',
    content: '',
    tags: '',
    visibility: 'private',
  })

  const loadInitialData = async (): Promise<void> => {
    if (!noteId) return
    const data = await getNote(noteId)
    if (data) {
      form.title = data.title
      form.content = data.content
      form.tags = Array.isArray(data.tags) ? data.tags.join(', ') : ''
      form.visibility = data.visibility ?? 'private'
    } else {
      router.back()
    }
  }

  const handleSave = async (): Promise<void> => {
    if (!form.title.trim() || !form.content.trim()) {
      ElMessage.warning('標題與內容為必填')
      return
    }

    const formattedTags =
      typeof form.tags === 'string'
        ? form.tags
            .split(/[,，]/)
            .map((t) => t.trim())
            .filter((t) => t !== '')
        : []

    if (isEditMode.value && noteId) {
      const success = await updateNote(noteId, {
        title: form.title,
        content: form.content,
        tags: formattedTags,
        visibility: form.visibility,
      })
      if (success) {
        void router.push({ name: 'NoteDetail', params: { id: noteId } })
      }
    } else {
      const res = await createNote({
        title: form.title,
        content: form.content,
        tags: formattedTags,
        visibility: form.visibility,
      })
      if (res) {
        void router.push({ name: 'NoteDetail', params: { id: res.id } })
      }
    }
  }

  const goBack = (): void => {
    router.back()
  }

  onMounted(() => {
    void loadInitialData()
  })

  return {
    isEditMode,
    isLoading,
    isSaving,
    form,
    handleSave,
    goBack,
  }
}
