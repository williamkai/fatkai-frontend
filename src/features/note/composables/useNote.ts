import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { noteAPI } from '../api'
import type { NoteCreate, NoteRead, NoteUpdate } from '../types'

export interface UseNoteReturn {
  isLoading: Ref<boolean>
  isSaving: Ref<boolean>
  getNote: (id: number) => Promise<NoteRead | null>
  createNote: (data: NoteCreate) => Promise<NoteRead | null>
  updateNote: (id: number, data: NoteUpdate) => Promise<NoteRead | null>
  deleteNote: (id: number) => Promise<boolean>
}

export function useNote(): UseNoteReturn {
  const isLoading = ref(false)
  const isSaving = ref(false)
  let loadingRequestCount = 0

  const getNote = async (id: number): Promise<NoteRead | null> => {
    loadingRequestCount += 1
    isLoading.value = true
    try {
      const res = await noteAPI.getById(id)
      return res.result ? res.data : null
    } catch (error) {
      showComposableApiErrorToast(error, '讀取筆記失敗', { silentCodes: ['RES_NOT_FOUND'] })
      return null
    } finally {
      loadingRequestCount -= 1
      isLoading.value = loadingRequestCount > 0
    }
  }

  const createNote = async (data: NoteCreate): Promise<NoteRead | null> => {
    if (isSaving.value) return null
    isSaving.value = true
    try {
      const res = await noteAPI.create(data)
      if (!res.result) return null
      ElMessage.success('筆記建立成功')
      return res.data
    } catch (error) {
      showComposableApiErrorToast(error, '建立失敗')
      return null
    } finally {
      isSaving.value = false
    }
  }

  const updateNote = async (id: number, data: NoteUpdate): Promise<NoteRead | null> => {
    if (isSaving.value) return null
    isSaving.value = true
    try {
      const res = await noteAPI.update(id, data)
      if (!res.result) return null
      ElMessage.success('變更已儲存')
      return res.data
    } catch (error) {
      showComposableApiErrorToast(error, '更新失敗')
      return null
    } finally {
      isSaving.value = false
    }
  }

  const deleteNote = async (id: number): Promise<boolean> => {
    if (isSaving.value) return false
    isSaving.value = true
    try {
      return await confirmAndDelete(
        async () => {
          const res = await noteAPI.delete(id)
          return res.result
        },
        {
          message: '確定要永久刪除這則筆記嗎？',
          successMessage: '筆記已刪除',
          messageBoxOptions: { confirmButtonClass: 'el-button--danger' },
        },
      )
    } finally {
      isSaving.value = false
    }
  }

  return {
    isLoading,
    isSaving,
    getNote,
    createNote,
    updateNote,
    deleteNote,
  }
}
