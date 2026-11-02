/**
 * 後臺 Menu Item 管理：列表（useBaseList）＋新增／修改／停用／刪除／圖片上傳。
 * 錯誤回饋：409／422 由全域 handleError 顯示後端訊息；404（全域靜音）由這裡補一則並重讀列表。
 */
import type { Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import type { ApiResponse } from '@/core/types'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { adminMenuItemAPI } from '../api'
import { MENU_ITEM_PAGE_SIZE } from '../constants/menuItemInput'
import type {
  MenuItem,
  MenuItemCreate,
  MenuItemFileUpload,
  MenuItemQueryParams,
  MenuItemUpdate,
} from '../types'

/** 修改結果：not_found 代表菜色已在別處刪除（已提示並重讀），呼叫端應關閉編輯畫面 */
export type MenuItemWriteResult = 'ok' | 'not_found' | 'failed'

export interface UseAdminMenuItemsReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isSubmitting: Ref<boolean>
  isUploading: Ref<boolean>
  menuItems: Ref<MenuItem[]>
  total: Ref<number>
  queryParams: MenuItemQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  createItem: (data: MenuItemCreate, imageFile?: File | null) => Promise<MenuItem | null>
  uploadImage: (id: number, file: File) => Promise<string | null>
  updateItem: (id: number, data: MenuItemUpdate) => Promise<MenuItemWriteResult>
  toggleActive: (item: MenuItem, value: boolean) => Promise<boolean>
  deleteItem: (item: MenuItem) => Promise<boolean>
}

/** 空關鍵字與「全部」篩選不送出 */
export function toMenuItemListParams(params: MenuItemQueryParams): MenuItemQueryParams {
  const { keyword, is_active, ...rest } = params
  const trimmed = keyword?.trim()
  return {
    ...rest,
    ...(trimmed ? { keyword: trimmed } : {}),
    ...(is_active === null || is_active === undefined ? {} : { is_active }),
  }
}

const isNotFound = (error: unknown): boolean =>
  error instanceof AppError && error.code === 'RES_NOT_FOUND'

export function useAdminMenuItems(): UseAdminMenuItemsReturn {
  const {
    list: menuItems,
    total,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    handleDelete,
    isLoading,
    loadError,
  } = useBaseList<MenuItem, MenuItemQueryParams>(
    {
      list: (params) => adminMenuItemAPI.list(toMenuItemListParams(params)),
      delete: adminMenuItemAPI.delete,
    },
    {
      page: 1,
      per_page: MENU_ITEM_PAGE_SIZE,
      keyword: '',
      is_active: null,
      sort_by: 'updated_at',
      order: 'desc',
    },
  )

  const isSubmitting = ref(false)

  const { isUploading, uploadImage: uploadCatalogImage } = useCatalogImageUpload<
    MenuItem,
    MenuItemFileUpload
  >({
    list: menuItems,
    requireOnline: false,
    upload: async (id: number, file: File): Promise<ApiResponse<MenuItemFileUpload>> => {
      try {
        return await adminMenuItemAPI.upload(id, file)
      } catch (error: unknown) {
        if (isNotFound(error)) void fetchData()
        // 交回共用上傳流程顯示一次錯誤訊息。
        throw error
      }
    },
  })

  const uploadImage = async (id: number, file: File): Promise<string | null> => {
    const url = await uploadCatalogImage(id, file)
    // 上傳會更新 updated_at；重讀列表才能反映目前的排序。
    if (url !== null) void fetchData()
    return url
  }

  /** 失敗時：404 代表別處已刪除，提示後重讀；其他錯誤只補未經全域處理的 toast */
  const handleWriteError = (error: unknown, fallback: string): void => {
    showComposableApiErrorToast(error, fallback)
    if (isNotFound(error)) void fetchData()
  }

  const submit = async (
    run: () => Promise<{ result: boolean; message?: string }>,
    successMessage: string,
    failMessage: string,
  ): Promise<MenuItemWriteResult> => {
    if (isSubmitting.value) return 'failed'
    isSubmitting.value = true
    try {
      const response = await run()
      if (!response.result) {
        ElMessage.error(response.message || failMessage)
        return 'failed'
      }
      ElMessage.success(successMessage)
      void fetchData()
      return 'ok'
    } catch (error: unknown) {
      handleWriteError(error, failMessage)
      return isNotFound(error) ? 'not_found' : 'failed'
    } finally {
      isSubmitting.value = false
    }
  }

  const createItem = async (
    data: MenuItemCreate,
    imageFile: File | null = null,
  ): Promise<MenuItem | null> => {
    if (isSubmitting.value) return null
    isSubmitting.value = true
    try {
      const response = await adminMenuItemAPI.create(data)
      if (!response.result) {
        ElMessage.error(response.message || '新增菜色失敗')
        return null
      }
      ElMessage.success('菜色已新增')
      void fetchData()
      // 圖片上傳失敗由共用流程提示；菜色仍已建立，不回滾也不要求重送新增。
      if (imageFile) await uploadImage(response.data.id, imageFile)
      return response.data
    } catch (error: unknown) {
      handleWriteError(error, '新增菜色失敗')
      return null
    } finally {
      isSubmitting.value = false
    }
  }

  const updateItem = (id: number, data: MenuItemUpdate): Promise<MenuItemWriteResult> =>
    submit(() => adminMenuItemAPI.update(id, data), '菜色已更新', '更新菜色失敗')

  const toggleActive = async (item: MenuItem, value: boolean): Promise<boolean> =>
    (await submit(
      () => adminMenuItemAPI.update(item.id, { is_active: value }),
      value ? `「${item.name}」已啟用` : `「${item.name}」已停用`,
      '切換啟用狀態失敗',
    )) === 'ok'

  const deleteItem = (item: MenuItem): Promise<boolean> =>
    handleDelete(item.id, `確定要刪除「${item.name}」嗎？刪除後名稱可再使用。`, (error) =>
      handleWriteError(error, '刪除菜色失敗'),
    )

  onMounted(() => {
    void fetchData()
  })

  return {
    isLoading,
    loadError,
    isSubmitting,
    isUploading,
    menuItems,
    total,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    createItem,
    uploadImage,
    updateItem,
    toggleActive,
    deleteItem,
  }
}
