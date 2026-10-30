import type { ComputedRef, Ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import {
  NOTE_CONTENT_MAX_LENGTH,
  NOTE_TAG_MAX_ITEMS,
  NOTE_TAG_MAX_LENGTH,
} from '../constants/noteLimits'
import type { NoteVisibility, NoteVisibilityState } from '../types'
import { parseNoteRouteId } from '../utils/noteRouteParam'
import { useNote } from './useNote'

/**
 * 表單的可見性只認識私人／公開；pending/rejected 代表使用者曾經申請過公開，
 * 映射成「公開」讓 radio 顯示為已選公開──維持原狀態送出即等同重新申請（後端會轉回 pending）。
 */
function toEditableVisibility(state: NoteVisibilityState): NoteVisibility {
  return state === 'private' ? 'private' : 'public'
}

export interface NoteEditFormState {
  title: string
  content: string
  tags: string
  visibility: NoteVisibility
}

export interface UseNoteEditFlowReturn {
  isEditMode: ComputedRef<boolean>
  isLoading: Ref<boolean>
  /** 表單（含 VditorEditor）是否已可顯示；編輯模式須等資料載入完成才會變 true，且不會再變回 false。 */
  isReady: Ref<boolean>
  isSaving: Ref<boolean>
  isUploadPending: Ref<boolean>
  form: NoteEditFormState
  /** 編輯模式下，載入當下的實際狀態（含 pending/rejected）；新增模式固定為 'private'。 */
  currentVisibilityState: Ref<NoteVisibilityState>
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
  /*
   * 新增模式沒有資料要載入，一開始就可以顯示表單；編輯模式要等 loadInitialData
   * 把資料寫進 form 之後才能顯示，避免 VditorEditor 用空字串掛載一次、
   * isLoading 切回 false 後又被整個拆掉重掛（Vditor 非同步初始化中途被
   * destroy() 可能導致重掛後內容寫不進去，見 loadInitialData 內的設定時機）。
   */
  const isReady = ref(!hasEditRouteParam)
  const loadGuard = useAsyncGuard()
  const saveGuard = useAsyncGuard()

  const form = reactive<NoteEditFormState>({
    title: '',
    content: '',
    tags: '',
    visibility: 'private',
  })
  const currentVisibilityState = ref<NoteVisibilityState>('private')
  const savedSnapshot = ref(JSON.stringify(form))
  const hasUnsavedChanges = computed(
    () => isReady.value && JSON.stringify(form) !== savedSnapshot.value,
  )

  onBeforeRouteLeave(async (): Promise<boolean> => {
    if (!hasUnsavedChanges.value) return true
    try {
      await ElMessageBox.confirm('筆記有尚未儲存的變更，確定要放棄並離開嗎？', '尚未儲存', {
        confirmButtonText: '放棄並離開',
        cancelButtonText: '繼續編輯',
        type: 'warning',
      })
      return true
    } catch (error: unknown) {
      if (error !== 'cancel' && error !== 'close')
        showComposableApiErrorToast(error, '無法確認離開，請稍後再試')
      return false
    }
  })

  const preventUnsavedUnload = (event: BeforeUnloadEvent): void => {
    if (!hasUnsavedChanges.value) return
    event.preventDefault()
    event.returnValue = ''
  }
  onMounted(() => window.addEventListener('beforeunload', preventUnsavedUnload))
  onUnmounted(() => window.removeEventListener('beforeunload', preventUnsavedUnload))

  /** 直接開網址或重新整理時沒有上一頁，router.back() 無作用會停在空白頁，改回筆記列表 */
  const leaveEditor = (): void => {
    if (window.history.state?.back) {
      router.back()
      return
    }
    void router.replace({ name: 'NoteList' })
  }

  const loadInitialData = async (): Promise<void> => {
    if (!hasEditRouteParam) return
    if (noteId === null) {
      leaveEditor()
      return
    }
    const result = await loadGuard.run(() => getNote(noteId))
    if (!result.ok) return
    const data = result.value
    if (data) {
      form.title = data.title
      form.content = data.content
      form.tags = Array.isArray(data.tags) ? data.tags.join(', ') : ''
      currentVisibilityState.value = data.visibility ?? 'private'
      form.visibility = toEditableVisibility(currentVisibilityState.value)
      savedSnapshot.value = JSON.stringify(form)
      isReady.value = true
    } else {
      leaveEditor()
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

    // 對齊後端 note_schema 限制（content ≤ 250000、tags ≤ 20 個且每個 ≤ 50），避免送出後才 422
    if (form.content.length > NOTE_CONTENT_MAX_LENGTH) {
      ElMessage.warning(`內容過長（上限 ${NOTE_CONTENT_MAX_LENGTH} 字）`)
      return
    }
    if (formattedTags.length > NOTE_TAG_MAX_ITEMS) {
      ElMessage.warning(`標籤最多 ${NOTE_TAG_MAX_ITEMS} 個`)
      return
    }
    if (formattedTags.some((tag) => tag.length > NOTE_TAG_MAX_LENGTH)) {
      ElMessage.warning(`單一標籤最長 ${NOTE_TAG_MAX_LENGTH} 字`)
      return
    }

    const savingSnapshot = JSON.stringify(form)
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
        savedSnapshot.value = savingSnapshot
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
        savedSnapshot.value = savingSnapshot
        void router.push({ name: 'NoteDetail', params: { id: result.value.id } })
      }
    }
  }

  const goBack = (): void => {
    if (isSaving.value || isUploadPending.value) return
    leaveEditor()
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
    isReady,
    isSaving,
    isUploadPending,
    form,
    currentVisibilityState,
    setUploadPending,
    handleSave,
    goBack,
  }
}
