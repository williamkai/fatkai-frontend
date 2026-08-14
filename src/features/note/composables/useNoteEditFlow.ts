import type { ComputedRef, Ref } from 'vue'

import type { NoteVisibility } from '../types'
import { parseNoteRouteId } from '../utils/noteRouteParam'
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
  isUploadPending: Ref<boolean>
  form: NoteEditFormState
  setUploadPending: (isPending: boolean) => void
  handleSave: () => Promise<void>
  goBack: () => void
}

export function useNoteEditFlow(): UseNoteEditFlowReturn {
  const route = useRoute()
  const router = useRouter()
  const rawNoteId = route.params.id
  const noteId = rawNoteId === undefined ? null : parseNoteRouteId(rawNoteId)
  const hasEditRouteParam = rawNoteId !== undefined
  const isEditMode = computed(() => noteId !== null)

  const { isLoading, isSaving, getNote, createNote, updateNote } = useNote()
  const isUploadPending = ref(false)
  const loadGuard = useAsyncGuard()
  const saveGuard = useAsyncGuard()

  const form = reactive<NoteEditFormState>({
    title: '',
    content: '',
    tags: '',
    visibility: 'private',
  })

  const loadInitialData = async (): Promise<void> => {
    if (!hasEditRouteParam) return
    if (noteId === null) {
      router.back()
      return
    }
    const result = await loadGuard.run(() => getNote(noteId))
    if (!result.ok) return
    const data = result.value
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
    if (isSaving.value) return
    if (isUploadPending.value) {
      ElMessage.warning('圖片上傳中，完成後才能儲存筆記')
      return
    }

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
      const result = await saveGuard.run(() =>
        updateNote(noteId, {
          title: form.title,
          content: form.content,
          tags: formattedTags,
          visibility: form.visibility,
        }),
      )
      if (result.ok && result.value) {
        void router.push({ name: 'NoteDetail', params: { id: noteId } })
      }
    } else {
      const result = await saveGuard.run(() =>
        createNote({
          title: form.title,
          content: form.content,
          tags: formattedTags,
          visibility: form.visibility,
        }),
      )
      if (result.ok && result.value) {
        void router.push({ name: 'NoteDetail', params: { id: result.value.id } })
      }
    }
  }

  const goBack = (): void => {
    if (isSaving.value || isUploadPending.value) return
    router.back()
  }

  const setUploadPending = (isPending: boolean): void => {
    isUploadPending.value = isPending
  }

  onMounted(() => {
    void loadInitialData()
  })

  return {
    isEditMode,
    isLoading,
    isSaving,
    isUploadPending,
    form,
    setUploadPending,
    handleSave,
    goBack,
  }
}
