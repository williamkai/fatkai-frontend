import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { adminImageTransformAPI } from '../api'
import type { GenerationParams, ImageTransformStyleAdminRead } from '../types'
import {
  cloneGenerationParams,
  createDefaultGenerationParams,
  validateGenerationParams,
  validateStyleFields,
} from '../utils/imageTransformParams'

export interface AdminImageTransformStyleForm {
  code: string
  name: string
  description: string
  is_active: boolean
  sort_order: number
  params: GenerationParams
}

export interface UseAdminImageTransformStylesReturn {
  styles: Ref<ImageTransformStyleAdminRead[]>
  isLoading: Ref<boolean>
  isSaving: Ref<boolean>
  /** 正在切換啟用狀態的風格 id */
  togglingId: Ref<number | null>
  showDialog: Ref<boolean>
  /** 編輯中的風格 id；新增時為 null */
  editingId: Ref<number | null>
  form: AdminImageTransformStyleForm
  fetchStyles: () => Promise<void>
  /** 開啟新增表單；可帶入試跑的參數 */
  openCreate: (params?: GenerationParams) => void
  openEdit: (style: ImageTransformStyleAdminRead) => void
  /** 新增時把既有風格的生成參數複製到表單（名稱、代碼等基本欄位不動） */
  copyParamsFromStyle: (styleId: number) => void
  submitAndClose: () => Promise<void>
  toggleActive: (style: ImageTransformStyleAdminRead, isActive: boolean) => Promise<void>
  deleteStyle: (style: ImageTransformStyleAdminRead) => Promise<void>
}

export function useAdminImageTransformStyles(): UseAdminImageTransformStylesReturn {
  const styles = ref<ImageTransformStyleAdminRead[]>([])
  const isLoading = ref(false)
  const isSaving = ref(false)
  const togglingId = ref<number | null>(null)
  const showDialog = ref(false)
  const editingId = ref<number | null>(null)
  const form = reactive<AdminImageTransformStyleForm>({
    code: '',
    name: '',
    description: '',
    is_active: true,
    sort_order: 0,
    params: createDefaultGenerationParams(),
  })
  const guard = useAsyncGuard()

  const fetchStyles = async (): Promise<void> => {
    isLoading.value = true
    // 過期（已有較新的請求）或已卸載時不動 isLoading，交給最新一次請求收尾
    let isCurrent = true
    try {
      const result = await guard.run(() => adminImageTransformAPI.listStyles())
      if (!result.ok) {
        isCurrent = false
        return
      }
      if (result.value.result) styles.value = result.value.data
      else ElMessage.error(result.value.message || '載入風格失敗')
    } catch (error) {
      showComposableApiErrorToast(error, '載入風格失敗')
    } finally {
      if (isCurrent) isLoading.value = false
    }
  }

  const replaceStyle = (updated: ImageTransformStyleAdminRead): void => {
    styles.value = styles.value.map((item) => (item.id === updated.id ? updated : item))
  }

  const openCreate = (params?: GenerationParams): void => {
    editingId.value = null
    Object.assign(form, {
      code: '',
      name: '',
      description: '',
      is_active: true,
      sort_order: 0,
      params: params ? cloneGenerationParams(params) : createDefaultGenerationParams(),
    })
    showDialog.value = true
  }

  const openEdit = (style: ImageTransformStyleAdminRead): void => {
    editingId.value = style.id
    Object.assign(form, {
      code: style.code,
      name: style.name,
      description: style.description,
      is_active: style.is_active,
      sort_order: style.sort_order,
      params: cloneGenerationParams(style.params),
    })
    showDialog.value = true
  }

  const copyParamsFromStyle = (styleId: number): void => {
    const source = styles.value.find((item) => item.id === styleId)
    if (!source) return
    form.params = cloneGenerationParams(source.params)
  }

  const save = async (): Promise<boolean> => {
    const id = editingId.value
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      is_active: form.is_active,
      sort_order: form.sort_order,
      params: { ...cloneGenerationParams(form.params), prompt: form.params.prompt.trim() },
    }
    const response =
      id === null
        ? await adminImageTransformAPI.createStyle({ code: form.code, ...payload })
        : await adminImageTransformAPI.updateStyle(id, payload)
    if (!response.result) {
      ElMessage.error(response.message || '儲存失敗')
      return false
    }
    ElMessage.success(id === null ? '風格已新增' : '風格已更新')
    await fetchStyles()
    return true
  }

  const submitAndClose = async (): Promise<void> => {
    if (isSaving.value) return
    const warning =
      validateStyleFields(form, editingId.value === null) ?? validateGenerationParams(form.params)
    if (warning) {
      ElMessage.warning(warning)
      return
    }
    isSaving.value = true
    try {
      if (await save()) showDialog.value = false
    } catch (error) {
      // 400（檔案不在模型清單）、409（代碼重複／worker 未上線）等以後端訊息為準
      showComposableApiErrorToast(error, '儲存失敗')
    } finally {
      isSaving.value = false
    }
  }

  const toggleActive = async (
    style: ImageTransformStyleAdminRead,
    isActive: boolean,
  ): Promise<void> => {
    if (togglingId.value !== null) return
    togglingId.value = style.id
    try {
      const response = await adminImageTransformAPI.updateStyle(style.id, { is_active: isActive })
      if (!response.result) {
        ElMessage.error(response.message || '更新失敗')
        return
      }
      replaceStyle(response.data)
      ElMessage.success(isActive ? '已啟用風格' : '已停用風格')
    } catch (error) {
      showComposableApiErrorToast(error, '更新失敗')
    } finally {
      togglingId.value = null
    }
  }

  const deleteStyle = async (style: ImageTransformStyleAdminRead): Promise<void> => {
    await confirmAndDelete(
      async () => {
        const response = await adminImageTransformAPI.deleteStyle(style.id)
        if (!response.result) {
          ElMessage.error(response.message || '刪除失敗')
          return false
        }
        return true
      },
      {
        message: `確定要刪除風格「${style.name}」嗎？使用者將無法再選擇，已完成的轉換紀錄不受影響。`,
        successMessage: '風格已刪除',
        afterSuccess: fetchStyles,
      },
    )
  }

  onMounted(() => {
    void fetchStyles()
  })

  return {
    styles,
    isLoading,
    isSaving,
    togglingId,
    showDialog,
    editingId,
    form,
    fetchStyles,
    openCreate,
    openEdit,
    copyParamsFromStyle,
    submitAndClose,
    toggleActive,
    deleteStyle,
  }
}
