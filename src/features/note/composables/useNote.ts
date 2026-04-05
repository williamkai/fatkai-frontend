import { AppError } from '@/core/errors'
import { noteAPI } from '../api'
import type { NoteCreate, NoteUpdate } from '../types'

export function useNote() {
  const isLoading = ref(false)
  const isSaving = ref(false)

  const getNote = async (id: number) => {
    isLoading.value = true
    try {
      const res = await noteAPI.getById(id)
      return res.result ? res.data : null
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        if (error.code === 'RES_NOT_FOUND') return null
        ElMessage.error('讀取筆記失敗')
      }
      return null
    } finally {
      isLoading.value = false
    }
  }

  const createNote = async (data: NoteCreate) => {
    isSaving.value = true
    try {
      const res = await noteAPI.create(data)
      ElMessage.success('筆記建立成功')
      return res.data
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('建立失敗')
      }
      return null
    } finally {
      isSaving.value = false
    }
  }

  const updateNote = async (id: number, data: NoteUpdate) => {
    isSaving.value = true
    try {
      const res = await noteAPI.update(id, data)
      ElMessage.success('變更已儲存')
      return res.data
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('更新失敗')
      }
      return null
    } finally {
      isSaving.value = false
    }
  }

  const deleteNote = async (id: number) => {
    try {
      await ElMessageBox.confirm('確定要永久刪除這則筆記嗎？', '刪除確認', {
        type: 'warning',
        confirmButtonClass: 'el-button--danger',
      })
      const res = await noteAPI.delete(id)
      if (res.result) ElMessage.success('筆記已刪除')
      return res.result
    } catch (error) {
      if (error === 'cancel') return false
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('刪除失敗')
      }
      return false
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
