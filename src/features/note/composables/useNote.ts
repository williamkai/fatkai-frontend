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

  const getNote = async (id: number): Promise<NoteRead | null> => {
    isLoading.value = true
    try {
      const res = await noteAPI.getById(id)
      return res.result ? res.data : null
    } catch (error) {
      showComposableApiErrorToast(error, '讀取筆記失敗', { silentCodes: ['RES_NOT_FOUND'] })
      return null
    } finally {
      isLoading.value = false
    }
  }

  const createNote = async (data: NoteCreate): Promise<NoteRead | null> => {
    isSaving.value = true
    try {
      const res = await noteAPI.create(data)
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
    isSaving.value = true
    try {
      const res = await noteAPI.update(id, data)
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
    return confirmAndDelete(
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
